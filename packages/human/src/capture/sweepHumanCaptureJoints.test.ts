import assert from "node:assert/strict";
import type { IAutoMovieBone, IAutoMovieTransform } from "@automovie/interface";
import { test } from "vitest";

import type { IHumanCapturePoseEntry } from "./IHumanCapturePoseEntry";
import { sweepHumanCaptureJoints } from "./sweepHumanCaptureJoints";

/** A paired limb, an unpaired left bone and a root exercise both one-sided and zero-based ranges. */
test("the sweep keeps only distinct nonzero angles and skips the root and mirrored side", (): void => {
  const rest: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
  function bone(name: IAutoMovieBone["bone"]): IAutoMovieBone {
    return {
      bone: name,
      parent: name === "hips" ? null : "hips",
      rest,
      constraint: {
        flexion: { min: 0, max: 40 },
        abduction: null,
        twist: { min: -20, max: -10 },
      },
    };
  }
  const entries: IHumanCapturePoseEntry[] = sweepHumanCaptureJoints({
    bones: [bone("hips"), bone("leftUpperArm"), bone("rightUpperArm"), bone("leftUpperLeg")],
  });
  assert.deepEqual(entries.map((entry: IHumanCapturePoseEntry): string => entry.name), [
    "rightUpperArm.flexion20",
    "rightUpperArm.flexion40",
    "rightUpperArm.twist-20",
    "rightUpperArm.twist-15",
    "rightUpperArm.twist-10",
    "leftUpperLeg.flexion20",
    "leftUpperLeg.flexion40",
    "leftUpperLeg.twist-20",
    "leftUpperLeg.twist-15",
    "leftUpperLeg.twist-10",
  ]);
  const turn: IHumanCapturePoseEntry = entries[3]!;
  assert.equal(turn.joints.length, 1);
  assert.equal(turn.joints[0]!.bone, "rightUpperArm");
  assert.equal(turn.joints[0]!.flexion, null);
  assert.equal(turn.joints[0]!.abduction, null);
  assert.equal(turn.joints[0]!.twist, -15);
});
