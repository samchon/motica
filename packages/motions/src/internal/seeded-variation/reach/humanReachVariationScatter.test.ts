import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { HUMAN_REACH_VARIATION_NONE } from "./HUMAN_REACH_VARIATION_NONE";
import { humanReachVariationScatter } from "./humanReachVariationScatter";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const TARGET: IAutoMovieMotionFrameTarget = {
  type: "world",
  transform: { position: { x: 0, y: 1, z: 0.5 }, rotation: IDENTITY },
};

describe("humanReachVariationScatter", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  const untoleranced: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "hand", side: "right" },
    target: TARGET,
  };
  const ballGoal: IAutoMovieMotionHumanEffectorGoal = {
    ...untoleranced,
    tolerance: { position: { type: "ball", radius: 0.05 } },
  };

  test("returns zero scatter for negligible moves or goals without positional tolerance", () => {
    assert.equal(
      requireMotionValue(humanReachVariationScatter(context, {
        goal: ballGoal,
        rotation: IDENTITY,
        from: { x: 0, y: 0, z: 0 },
        to: { x: 0, y: 0, z: 1e-7 },
        channel: "reach",
      })),
      HUMAN_REACH_VARIATION_NONE,
    );
    assert.equal(
      requireMotionValue(humanReachVariationScatter(context, {
        goal: untoleranced,
        rotation: IDENTITY,
        from: { x: 0, y: 0, z: 0 },
        to: { x: 0, y: 0, z: 0.5 },
        channel: "reach",
      })),
      HUMAN_REACH_VARIATION_NONE,
    );
  });

  test("draws an offset collinear with the movement direction and bounded by half the goal width", () => {
    const result = requireMotionValue(humanReachVariationScatter(context, {
      goal: ballGoal,
      rotation: IDENTITY,
      from: { x: 0, y: 1, z: 0 },
      to: { x: 0.3, y: 1, z: 0.4 },
      channel: "reach",
    }));
    // Direction is (0.6, 0, 0.8), so y-component and cross product must vanish.
    assert.ok(Math.abs(result.offset.y) < 1e-12);
    assert.ok(Math.abs(result.offset.x * 0.8 - result.offset.z * 0.6) < 1e-12);
    assert.ok(AutoMovieEngineVector3.length(result.offset) <= 0.05 + 1e-12);
    assert.ok(result.variations.length >= 2);
  });
});
