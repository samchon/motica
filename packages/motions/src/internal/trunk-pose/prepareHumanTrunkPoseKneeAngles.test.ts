import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineDefaultHumanoidRom } from "@automovie/engine";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanTrunkPoseFlexionLimit } from "./humanTrunkPoseFlexionLimit";
import { prepareHumanTrunkPoseKneeAngles } from "./prepareHumanTrunkPoseKneeAngles";

const footLimit: number = humanTrunkPoseFlexionLimit(AutoMovieEngineDefaultHumanoidRom.leftFoot);
const hipRange: number = humanTrunkPoseFlexionLimit(AutoMovieEngineDefaultHumanoidRom.leftUpperLeg);

test("tilts the shank by the ankle's dorsiflexion plus the heel and the thigh by the rest of the knee", () => {
  const angles: ReturnType<ReturnType<typeof prepareHumanTrunkPoseKneeAngles>> = prepareHumanTrunkPoseKneeAngles(10, "depth")(50, 5);
  assert.deepEqual(requireMotionValue(angles), { dorsiflexion: Math.min(10, footLimit), shankTilt: Math.min(10, footLimit) + 5, thighTilt: 50 - Math.min(10, footLimit) - 5, hipRange });
});

test("limits the dorsiflexion to the ankle's range", () => {
  assert.equal(requireMotionValue(prepareHumanTrunkPoseKneeAngles(1000, "depth")(0, 0)).dorsiflexion, footLimit);
});

test("refuses a knee whose thigh tilt reaches the hip's range, open at the maximum the heels allow", () => {
  const angles = prepareHumanTrunkPoseKneeAngles(10, "depth");
  const shank: number = Math.min(10, footLimit);
  const result: ReturnType<typeof angles> = angles(hipRange + shank, 0);
  assert.equal(result.value, null);
  const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.equal(refusal?.axis, "depth");
  assert.deepEqual(refusal?.feasible, { kind: "range", minimum: 0, maximum: hipRange + shank, unit: "degrees", open: "maximum" });
  assert.ok(angles(hipRange + shank - 1e-9, 0).success);
});
