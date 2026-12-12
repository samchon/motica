import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { prepareHumanTrunkResolve } from "../trunk-pose/prepareHumanTrunkResolve";
import { requireHeldStrokeReach } from "./requireHeldStrokeReach";

describe("requireHeldStrokeReach", () => {
  test("accepts empty targets without evaluating arm reach, admits wrist points inside upperArm + forearm, and refuses targets whose lever-shifted wrist exceeds reach", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<object> =
      motionActionContext(body, {});
    const shoulder: IAutoMovieVector3 = prepareHumanTrunkResolve(body, [
      "rightUpperArm",
    ])(context.entry.posture)[AutoMovieEngineBoneIndex.rightUpperArm]!
      .worldPosition;
    const armLimit: number = body.measure.upperArm + body.measure.forearm;
    const lever: IAutoMovieVector3 = { x: 0, y: 0, z: 0.25 };

    assert.ok(requireHeldStrokeReach(context, "right", [], { x: 99, y: 99, z: 99 }).success);

    const insideTarget: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      shoulder,
      { x: 0, y: 0, z: armLimit * 0.8 + lever.z },
    );
    assert.ok(requireHeldStrokeReach(context, "right", [insideTarget], lever).success);

    const beyondTarget: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      shoulder,
      { x: 0, y: 0, z: armLimit + 0.05 + lever.z },
    );
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(
      requireHeldStrokeReach(context, "right", [insideTarget, beyondTarget], lever),
    );
    assert.equal(finding.kind, "reach");
    assert.equal(finding.axis, "prop");
    assert.ok(typeof finding.value === "number" && Math.abs(finding.value - (armLimit + 0.05)) < 1e-6);
  });
});
