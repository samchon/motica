import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieArkitChannel,
  AutoMovieSkinJoint,
  IAutoMovieExpressionJoint,
  IAutoMovieLookAt,
} from "@automovie/interface";

import { HELPER_TEST_SKELETON } from "../test/helper-joints/HELPER_TEST_SKELETON";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { validateExpressionJoints } from "./validateExpressionJoints";

const LOOK_AT: IAutoMovieLookAt = {
  type: "bone",
  horizontalInner: 20,
  horizontalOuter: 30,
  verticalDown: 25,
  verticalUp: 15,
};

function binding(
  channel: string,
  joint: string,
  change: Partial<IAutoMovieExpressionJoint> = {},
): IAutoMovieExpressionJoint {
  return {
    channel: channel as AutoMovieArkitChannel,
    joint: joint as AutoMovieSkinJoint,
    flexion: 10,
    abduction: 0,
    twist: 0,
    ...change,
  };
}

function paths(
  bindings: IAutoMovieExpressionJoint[],
  lookAt?: IAutoMovieLookAt,
): string[] {
  const out = new AutoMovieEngineViolationCollector();
  validateExpressionJoints(bindings, HELPER_TEST_SKELETON, lookAt, "$joints", out);
  return out.items.map((item) => item.path);
}

describe("validateExpressionJoints", (): void => {
  test("admits channels on bones and helpers, and a slide on a helper", (): void => {
    assert.deepEqual(
      paths([
        binding("jawOpen", "jaw"),
        binding("eyeBlinkLeft", "leftUpperLid"),
        binding("eyeSquintLeft", "leftUpperLid"),
        binding("tongueOut", "tongueRoot", { translation: { x: 0, y: 0, z: 0.004 } }),
        binding("eyeLookDownLeft", "leftEye"),
      ]),
      [],
    );
  });

  test("refuses a name that is not an ARKit channel, an undeclared joint and a repeated pair", (): void => {
    assert.deepEqual(paths([binding("blink", "leftUpperLid")]), ["$joints[0].channel"]);
    assert.deepEqual(paths([binding("jawOpen", "chin")]), ["$joints[0].joint"]);
    assert.deepEqual(paths([binding("jawOpen", "jaw"), binding("jawOpen", "jaw")]), ["$joints[1]"]);
  });

  test("refuses a gaze channel under a bone gaze, which already turns the eyes", (): void => {
    assert.deepEqual(paths([binding("eyeLookDownLeft", "leftEye")], LOOK_AT), ["$joints[0].channel"]);
    assert.deepEqual(paths([binding("eyeBlinkLeft", "leftUpperLid")], LOOK_AT), []);
  });

  test("refuses a non-finite angle and any slide of a humanoid bone", (): void => {
    assert.deepEqual(paths([binding("jawOpen", "jaw", { twist: Number.NaN })]), ["$joints[0].twist"]);
    assert.deepEqual(paths([binding("jawOpen", "jaw", { translation: { x: 0, y: 0, z: 0.004 } })]), ["$joints[0].translation"]);
    assert.deepEqual(paths([binding("tongueOut", "tongueRoot", { translation: { x: 0, y: Number.POSITIVE_INFINITY, z: 0 } })]), ["$joints[0].translation.y"]);
  });
});
