import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, test } from "vitest";
import type {
  AutoMovieSkinHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieHumanTongueMotion,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import { humanTonguePosePrepare } from "./humanTonguePosePrepare";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 } as const;
const UNIT = { x: 1, y: 1, z: 1 } as const;

/** A head carrying a tongue root that slides forward and a tip that curls. */
const SKELETON: IAutoMovieSkeleton = {
  id: "tongue-test",
  bones: [
    {
      bone: "head",
      parent: null,
      rest: { translation: { x: 0, y: 1.6, z: 0 }, rotation: IDENTITY, scale: UNIT },
      constraint: null,
    },
  ],
  helpers: [
    {
      bone: "tongueRoot",
      parent: "head",
      rest: { translation: { x: 0, y: -0.05, z: 0.02 }, rotation: IDENTITY, scale: UNIT },
      constraint: { flexion: null, abduction: null, twist: null },
      slide: { min: { x: 0, y: 0, z: -0.004 }, max: { x: 0, y: 0, z: 0.01 } },
    },
    {
      bone: "tongueTip",
      parent: "tongueRoot",
      rest: { translation: { x: 0, y: 0, z: 0.05 }, rotation: IDENTITY, scale: UNIT },
      constraint: { flexion: { min: -45, max: 45 }, abduction: null, twist: null },
    },
  ],
};

function motion(
  field: IAutoMovieHumanTongueMotion["field"],
  direction: 1 | -1,
  joint: AutoMovieSkinHelperBone,
  flexion: number,
  z?: number,
): IAutoMovieHumanTongueMotion {
  return {
    field,
    direction,
    joint,
    flexion,
    abduction: 0,
    twist: 0,
    ...(z === undefined ? {} : { translation: { x: 0, y: 0, z } }),
  };
}

const MOTIONS: IAutoMovieHumanTongueMotion[] = [
  motion("protrusion", 1, "tongueRoot", 0, 0.008),
  motion("protrusion", -1, "tongueRoot", 0, -0.003),
  motion("curl", 1, "tongueTip", 30),
  motion("curl", -1, "tongueTip", -20),
  motion("tipElevation", 1, "tongueTip", 25),
];

function find(
  helpers: readonly IAutoMovieHelperPose[],
  bone: AutoMovieSkinHelperBone,
): IAutoMovieHelperPose | undefined {
  return helpers.find((h: IAutoMovieHelperPose): boolean => h.bone === bone);
}

describe("humanTonguePosePrepare", (): void => {
  const read = humanTonguePosePrepare({ skeleton: SKELETON, tongueMotions: MOTIONS });

  test("moves each joint by the magnitude of a field value times the motions of its sign", (): void => {
    assert.ok(nclose(find(read({ protrusion: 0.5 }), "tongueRoot")!.translation!.z, 0.004, 1e-15));
    assert.ok(nclose(find(read({ protrusion: -0.5 }), "tongueRoot")!.translation!.z, -0.0015, 1e-15));
    assert.ok(nclose(find(read({ curl: 0.5 }), "tongueTip")!.flexion!, 15, 1e-12));
    assert.ok(nclose(find(read({ curl: -0.5 }), "tongueTip")!.flexion!, -10, 1e-12));
  });

  test("adds the fields on a joint and clamps the sum to the helper's range", (): void => {
    // 0.5 * 30 + 0.4 * 25 = 25.
    assert.ok(nclose(find(read({ curl: 0.5, tipElevation: 0.4 }), "tongueTip")!.flexion!, 25, 1e-12));
    // 30 + 25 = 55 holds at 45; a full protrusion's 0.008 is inside 0.01.
    assert.ok(nclose(find(read({ curl: 1, tipElevation: 1 }), "tongueTip")!.flexion!, 45, 1e-12));
  });

  test("lists no helper for a resting tongue or a field without motions", (): void => {
    assert.deepEqual(read({}), []);
    assert.deepEqual(read({ width: 1, tipElevation: -1 }), []);
  });
});
