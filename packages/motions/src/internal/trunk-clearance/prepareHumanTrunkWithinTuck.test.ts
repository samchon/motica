import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { prepareReadHumanStance } from "../foot-support/prepareReadHumanStance";
import { prepareHumanHeadTargetPoint } from "../head-placement/prepareHumanHeadTargetPoint";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { IHumanTrunkPoseAxis } from "../trunk-pose/IHumanTrunkPoseAxis";
import { prepareHumanTrunkPoseAxis } from "../trunk-pose/prepareHumanTrunkPoseAxis";
import { prepareHumanTrunkWithinTuck } from "./prepareHumanTrunkWithinTuck";

describe("prepareHumanTrunkWithinTuck", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const limits: IAutoMovieMotionHumanLimits["joints"] = AutoMovieMotionHumanLimits.of(context).joints;
  const tuck = prepareHumanTrunkWithinTuck(body, limits);
  const standing: IAutoMovieMotionHumanPosture = prepareReadHumanStance(context)(0);
  const forehead: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieVector3 =
    prepareHumanHeadTargetPoint(context, "forehead");
  const hip: IHumanTrunkPoseAxis = prepareHumanTrunkPoseAxis(body)(standing);
  const radius = (point: IAutoMovieVector3): number => {
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(point, hip.point);
    return AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        offset,
        AutoMovieEngineVector3.scale(hip.axis, AutoMovieEngineVector3.dot(offset, hip.axis)),
      ),
    );
  };
  // A goal on the line from the hip axis through the forehead, `short`
  // metres nearer the axis than the forehead.
  const nearer = (short: number): IAutoMovieVector3 => {
    const from: IAutoMovieVector3 = forehead(standing);
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(from, hip.point);
    const along: IAutoMovieVector3 = AutoMovieEngineVector3.scale(hip.axis, AutoMovieEngineVector3.dot(offset, hip.axis));
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(offset, along);
    const length: number = AutoMovieEngineVector3.length(across);
    return AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(hip.point, along),
      AutoMovieEngineVector3.scale(across, (length - short) / length),
    );
  };
  const flexion = (posture: IAutoMovieMotionHumanPosture, joint: "neck" | "head"): number =>
    posture.joints[joint]?.[0] ?? 0;

  test("tucks the neck until the forehead's circle about the hip axis meets a nearer goal", () => {
    const goal: IAutoMovieVector3 = nearer(0.02);
    const tucked: IAutoMovieMotionHumanPosture = tuck(standing, forehead, goal, 0);
    assert.ok(Math.abs(radius(forehead(tucked)) - radius(goal)) < 1e-6, "the forehead lies at the goal's distance from the axis");
    assert.ok(flexion(tucked, "neck") > flexion(standing, "neck"), "the neck flexes");
    assert.equal(flexion(tucked, "head"), flexion(standing, "head"), "the neck alone suffices");
  });

  test("tucks only until the circle passes the goal within its tolerance", () => {
    // The goal lies on the forehead's own line from the axis, so its whole
    // tolerance is radial.
    const goal: IAutoMovieVector3 = nearer(0.02);
    const tucked: IAutoMovieMotionHumanPosture = tuck(standing, forehead, goal, 0.005);
    assert.ok(Math.abs(radius(forehead(tucked)) - (radius(goal) + 0.005)) < 1e-6, "the forehead stops the tolerance short of the goal's distance");
    assert.ok(flexion(tucked, "neck") < flexion(tuck(standing, forehead, goal, 0), "neck"), "a tolerance leaves the neck less to flex");
  });

  test("gives the head what the neck's range leaves, and both stay within their ranges", () => {
    const goal: IAutoMovieVector3 = nearer(0.2);
    const tucked: IAutoMovieMotionHumanPosture = tuck(standing, forehead, goal, 0);
    assert.ok(Math.abs(flexion(tucked, "neck") - limits.neck!.flexion.maximum) < 1e-9, "the neck takes its whole range first");
    assert.ok(flexion(tucked, "head") > flexion(standing, "head"), "the head flexes too");
    assert.ok(flexion(tucked, "head") <= limits.head!.flexion.maximum + 1e-9, "within the head's range");
    assert.ok(radius(forehead(tucked)) < radius(forehead(standing)), "the forehead comes nearer the axis");
  });

  test("keeps a posture whose head point is no farther from the axis than the goal, or within the goal's tolerance of it", () => {
    assert.equal(tuck(standing, forehead, nearer(-0.05), 0), standing);
    // A peek's goal lies at the forehead's own distance, read back a rounding
    // nearer, and a goal nearer by less than its tolerance needs no tuck.
    assert.equal(tuck(standing, forehead, nearer(1e-12), 0.005), standing);
    assert.equal(tuck(standing, forehead, nearer(0.004), 0.005), standing);
  });
});
