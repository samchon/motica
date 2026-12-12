import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieQuaternion } from "@automovie/interface";

import { prepareHumanToolStir } from "./prepareHumanToolStir";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const ROTATION: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const INPUT: Parameters<typeof prepareHumanToolStir>[0] = {
  subject: "vessel",
  inside: {
    frame: {
      translation: { x: 0, y: 0, z: 0 },
      rotation: ROTATION,
      scale: { x: 1, y: 1, z: 1 },
    },
    width: 1,
  },
  rim: {
    frame: {
      translation: { x: 0, y: 0.5, z: 0 },
      rotation: ROTATION,
      scale: { x: 1, y: 1, z: 1 },
    },
  },
  frame: { position: { x: 1, y: 1.5, z: 2 }, rotation: ROTATION },
  forward: { x: 0, y: 0, z: 1 },
  length: 0.28125,
  forearm: 0.375,
};

test("stir depth is halfway to the rim and radius respects the smaller bound", () => {
  assert.deepEqual(requireMotionValue(prepareHumanToolStir(INPUT)), {
    on: { x: 1, y: 1.75, z: 1.875 },
    radius: 0.125,
  });
  assert.deepEqual(
    requireMotionValue(prepareHumanToolStir({ ...INPUT, inside: { ...INPUT.inside, width: 0.25 } })),
    {
      on: { x: 1, y: 1.75, z: 1.9375 },
      radius: 0.0625,
    },
  );
});

test("stir refuses a missing working width and a spoon that only reaches its depth", () => {
  const narrow: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareHumanToolStir({
    ...INPUT,
    inside: { ...INPUT.inside, width: 0 },
  }));
  assert.deepEqual([narrow.kind, narrow.axis], ["affordance", "on"]);
  const short: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareHumanToolStir({ ...INPUT, length: 0.25 }));
  assert.deepEqual([short.kind, short.axis], ["reach", "prop"]);
});
