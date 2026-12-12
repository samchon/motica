import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { prepareHumanReachVariationAimed } from "./prepareHumanReachVariationAimed";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const TARGET: IAutoMovieMotionFrameTarget = {
  type: "world",
  transform: { position: { x: 0, y: 1, z: 0.5 }, rotation: IDENTITY },
};

describe("prepareHumanReachVariationAimed", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  const untoleranced: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "hand", side: "right" },
    target: TARGET,
  };

  test("falls back to minimum-jerk with no uses for negligible distance or non-positive duration", () => {
    const short = requireMotionValue(prepareHumanReachVariationAimed(context, {
      goal: untoleranced,
      rotation: IDENTITY,
      from: { x: 0, y: 1, z: 0 },
      to: { x: 0, y: 1, z: 1e-7 },
      start: 0,
      end: 1,
    }));
    assert.deepEqual(short.uses, []);
    assert.deepEqual(short.variations, []);
    assert.ok(Math.abs(short.progress(0.5) - 0.5) < 1e-12);

    const zeroTime = requireMotionValue(prepareHumanReachVariationAimed(context, {
      goal: untoleranced,
      rotation: IDENTITY,
      from: { x: 0, y: 1, z: 0 },
      to: { x: 0, y: 1, z: 0.4 },
      start: 1,
      end: 1,
    }));
    assert.deepEqual(zeroTime.uses, []);
    assert.ok(Math.abs(zeroTime.progress(0) - 0) < 1e-12);
    assert.ok(Math.abs(zeroTime.progress(1) - 1) < 1e-12);
  });

  test("reaches 0 at start and 1 at end, reading contact.point default only when tolerance is absent", () => {
    const withDefault = requireMotionValue(prepareHumanReachVariationAimed(context, {
      goal: untoleranced,
      rotation: IDENTITY,
      from: { x: 0, y: 1, z: 0 },
      to: { x: 0, y: 1, z: 0.4 },
      start: 0,
      end: 0.6,
    }));
    assert.equal(withDefault.uses.length, 1);
    assert.equal(withDefault.uses[0]!.key, "contact.point");
    assert.ok(Math.abs(withDefault.progress(0) - 0) < 1e-12);
    assert.ok(Math.abs(withDefault.progress(1) - 1) < 1e-12);

    const withBall = requireMotionValue(prepareHumanReachVariationAimed(context, {
      goal: { ...untoleranced, tolerance: { position: { type: "ball", radius: 0.04 } } },
      rotation: IDENTITY,
      from: { x: 0, y: 1, z: 0 },
      to: { x: 0, y: 1, z: 0.4 },
      start: 0,
      end: 0.6,
    }));
    assert.deepEqual(withBall.uses, []);
    assert.deepEqual(
      withBall.variations.map((use) => use.key),
      [
        "variation.impulse",
        "variation.undershoot",
        "variation.intercept",
        "variation.slope",
      ],
    );
    assert.ok(Math.abs(withBall.progress(1) - 1) < 1e-12);
  });
});
