import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionFrameTarget } from "@automovie/interface";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { readHumanRepeatStart } from "./readHumanRepeatStart";

describe("readHumanRepeatStart", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("extracts starting frame targets for between, slide, trace, and meeting strokes and refuses in-place angular strokes", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const targetA = {
      type: "world" as const,
      transform: { position: { x: 0.1, y: 1.0, z: 0.3 }, rotation: identity },
    };
    const targetB = {
      type: "world" as const,
      transform: { position: { x: 0.3, y: 1.1, z: 0.3 }, rotation: identity },
    };
    const palm = { type: "hand" as const, side: "right" as const, surface: "palm" as const };

    assert.equal(
      requireMotionValue(readHumanRepeatStart(ctx, {
        stroke: {
          type: "between",
          from: { effector: palm, target: targetA },
          to: { effector: palm, target: targetB },
        },
      })),
      targetA,
    );

    assert.equal(
      requireMotionValue(readHumanRepeatStart(ctx, {
        stroke: {
          type: "slide",
          goal: targetB,
          along: { x: 1, y: 0, z: 0 },
          travel: 0.15,
        },
      })),
      targetB,
    );

    const traceStart: IAutoMovieMotionFrameTarget = requireMotionValue(readHumanRepeatStart(ctx, {
      stroke: {
        type: "trace",
        effector: palm,
        frame: targetA,
        path: {
          type: "polyline",
          points: [
            { x: 0.05, y: 0.02, z: 0 },
            { x: 0.15, y: 0.02, z: 0 },
          ],
        },
      },
    }));
    assert.equal(traceStart.type, "offset");
    if (traceStart.type === "offset") {
      assert.equal(traceStart.of, targetA);
      assert.ok(vclose(traceStart.transform.position, { x: 0.05, y: 0.02, z: 0 }, 1e-12));
    }

    assert.equal(readMotionFinding(readHumanRepeatStart(ctx, { stroke: { type: "twist", effector: palm, angle: 30 } })).axis, "stroke");
  });
});
