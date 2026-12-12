import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieHumanTongueMotion,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";

import type { IHumanJawRig } from "./IHumanJawRig";
import { humanVisemeJoints } from "./humanVisemeJoints";

const MOTIONS: IAutoMovieHumanTongueMotion[] = [
  { field: "curl", direction: 1, joint: "tongueTip", flexion: 30, abduction: 0, twist: 0, translation: { x: 0, y: 0.001, z: 0 } },
  { field: "curl", direction: -1, joint: "tongueTip", flexion: -20, abduction: 0, twist: 0, translation: { x: 0, y: 0, z: 0 } },
  { field: "height", direction: 1, joint: "tongueTip", flexion: 4, abduction: 0, twist: 0, translation: { x: 0, y: 0.002, z: 0 } },
  { field: "height", direction: 1, joint: "tongueBody", flexion: -6, abduction: 0, twist: 0, translation: { x: 0, y: 0.003, z: 0 } },
  { field: "height", direction: -1, joint: "tongueBody", flexion: 5, abduction: 0, twist: 0, translation: { x: 0, y: -0.003, z: 0 } },
];

const JAWS: IHumanJawRig.IMotion[] = [
  {
    channel: "viseme_aa",
    flexion: 12,
    abduction: 0.5,
    twist: -0.25,
    rotation: [0, 0, 0, 1],
    residual: [0, 0, 0],
    incisorShift: [0, 0, 0],
  },
];

describe("humanVisemeJoints", (): void => {
  const joints: IAutoMovieVisemeJoint[] = humanVisemeJoints(
    JAWS,
    [
      {
        viseme: "DD",
        pose: { curl: 0.5, height: -0.25 },
        contact: { point: "tip", place: "ridge", estimate: false },
        target: [0, 0, 0],
        reached: [0, 0, 0],
      },
    ],
    MOTIONS,
  );

  test("turns the jaw by each viseme's jaw motion", (): void => {
    assert.deepEqual(joints[0], {
      viseme: "aa",
      joint: "jaw",
      flexion: 12,
      abduction: 0.5,
      twist: -0.25,
    });
  });

  test("sums each field's motions of its sign at its magnitude per helper, as the pose reader does", (): void => {
    const tip = joints.find((j) => j.viseme === "DD" && j.joint === "tongueTip")!;
    assert.equal(tip.flexion, 0.5 * 30);
    assert.equal(tip.translation!.y, 0.5 * 0.001);
    const body = joints.find((j) => j.viseme === "DD" && j.joint === "tongueBody")!;
    assert.equal(body.flexion, 0.25 * 5);
    assert.equal(body.translation!.y, 0.25 * -0.003);
    assert.equal(joints.length, 3);
  });
});
