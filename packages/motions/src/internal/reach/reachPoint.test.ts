import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareReadPreparedLimbFrame } from "../prepared-track-sampling/prepareReadPreparedLimbFrame";
import { reachPoint } from "./reachPoint";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const identity = { x: 0, y: 0, z: 0, w: 1 };

describe("reachPoint", async () => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "pointAt" | "relaxAt"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lead", length: 0.6, fixed: true, event: false },
      { name: "pointAt", length: 0.6, fixed: true },
      { name: "relaxAt", length: 0.4, fixed: true },
    ],
  }));

  test("aligns the wrist-to-index-knuckle ray along the shoulder-to-target line and refuses reversed times or targets behind the shoulder", () => {
    const targetPoint = { x: -0.2, y: 1.35, z: 1.2 };
    const part = requireMotionValue(reachPoint(context, {
      phases,
      side: "right",
      times: { point: "pointAt", relax: "relaxAt" },
      target: {
        type: "world",
        transform: { position: targetPoint, rotation: identity },
      },
    }));

    assert.deepEqual(part.events, [
      { name: "point", time: 0.6 },
      { name: "relax", time: 1.2 },
    ]);
    const limb = part.tracks.find((t) => t.type === "limb")!;
    assert.equal(limb.type, "limb");
    if (limb.type === "limb") {
      const frameAt = prepareReadPreparedLimbFrame(limb);
      const aimed = frameAt(0.6);
      const bones = body.poseResolution.resolveMap(context.entry.pose);
      const shoulder = bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
      const hand = bones[AutoMovieEngineBoneIndex.rightHand]!;
      const knuckle = bones[AutoMovieEngineBoneIndex.rightIndexProximal]!;
      const restFingerLocal = AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(hand.worldRotation),
        AutoMovieEngineVector3.subtract(knuckle.worldPosition, hand.worldPosition),
      );
      const aimedFingerDir = AutoMovieEngineVector3.normalize(
        AutoMovieEngineQuaternion.rotateVector(aimed.rotation, restFingerLocal),
      );
      const expectedDir = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract(targetPoint, shoulder),
      );
      assert.ok(vclose(aimedFingerDir, expectedDir, 1e-6));
    }

    const timeFinding: ReturnType<typeof readMotionFinding> = readMotionFinding(
      reachPoint(context, {
          phases,
          side: "right",
          times: { point: "relaxAt", relax: "pointAt" },
          target: { type: "world", transform: { position: targetPoint, rotation: identity } },
      }),
    );
    assert.equal(timeFinding.axis, "times");

    const targetFinding: ReturnType<typeof readMotionFinding> = readMotionFinding(
      reachPoint(context, {
          phases,
          side: "right",
          times: { point: "pointAt" },
          target: {
            type: "world",
            transform: { position: { x: 0, y: 1.3, z: -0.5 }, rotation: identity },
          },
      }),
    );
    assert.equal(targetFinding.axis, "target");
  });
});
