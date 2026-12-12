import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanTrunkPoseHingeWithin } from "./prepareHumanTrunkPoseHingeWithin";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHumanTrunkPoseHingeWithin", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const entry = motionActionContext(body, {}).entry.posture;
  const hinge = prepareHumanTrunkPoseHingeWithin(body, ["right"], "actor", "target")(entry);

  test("needs zero hip hinge when the wrist lies directly within arm reach of the standing shoulder", () => {
    const angle: number = requireMotionValue(hinge([
      {
        side: "right",
        point: { x: -0.2, y: body.measure.shoulderHeight - 0.1, z: 0.35 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    ]));
    assert.equal(Math.abs(angle), 0);
  });

  test("computes a strictly positive hinge for a low forward target and refuses an unreachable one", () => {
    const low: number = requireMotionValue(hinge([
      {
        side: "right",
        point: { x: -0.2, y: 0.45, z: 0.55 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    ]));
    assert.ok(low > 0 && low <= 120, `low=${low}`);

    const rejected: ReturnType<typeof hinge> = hinge([
      {
        side: "right",
        point: { x: 0, y: 0.2, z: 4.0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    ]);
    assert.equal(rejected.value, null);
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(rejected);
    assert.equal(error.kind, "reach");
    assert.equal(error.axis, "target");
  });
});
