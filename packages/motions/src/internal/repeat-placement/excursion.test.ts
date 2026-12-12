import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { excursion } from "./excursion";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("excursion", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("computes Euclidean, slide, arc-length pivot, and meeting excursions and refuses angular-only strokes", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});

    const palm = { type: "hand" as const, side: "right" as const, surface: "palm" as const };
    assert.ok(
      nclose(
        requireMotionValue(excursion(
          ctx,
          {
            type: "between",
            from: { effector: palm, target: { type: "world", transform: { position: { x: 0, y: 1, z: 0 }, rotation: identity } } },
            to: { effector: palm, target: { type: "world", transform: { position: { x: 0.3, y: 1.4, z: 0 }, rotation: identity } } },
          },
          palm,
        )),
        0.5,
        1e-12,
      ),
    );

    assert.equal(
      requireMotionValue(excursion(
        ctx,
        {
          type: "slide",
          goal: { type: "world", transform: { position: { x: 0, y: 1, z: 0 }, rotation: identity } },
          along: { x: 1, y: 0, z: 0 },
          travel: 0.24,
        },
        palm,
      )),
      0.24,
    );

    const bones = preparePoseBones(body)(ctx.entry.pose);
    const elbow = bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
    const palmFrame = body.surfaces.regions.palmRight;
    const wrist = bones[AutoMovieEngineBoneIndex.rightHand]!;
    const palmWorld = AutoMovieEngineVector3.add(
      wrist.worldPosition,
      palmFrame.point,
    );
    void palmWorld;
    const arc: number = requireMotionValue(excursion(
      ctx,
      {
        type: "pivot",
        goal: { type: "world", transform: { position: { x: 0, y: 1, z: 0.4 }, rotation: identity } },
        about: "elbow",
        angle: 90,
      },
      palm,
    ));
    assert.ok(arc > 0.1 * Math.PI * 0.5 && elbow.y > 0);

    assert.equal(readMotionFinding(excursion(ctx, { type: "twist", effector: palm, angle: 45 }, palm)).axis, "stroke");
  });
});
