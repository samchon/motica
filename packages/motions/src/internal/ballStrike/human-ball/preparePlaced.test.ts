import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieMotionHumanProp, IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";

import { preparePlaced } from "./preparePlaced";
import type { IBall } from "./IBall";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const ONE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

function ball(grip: IAutoMovieAffordance | undefined): IAutoMovieMotionHumanProp {
  return {
    subject: "ball",
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
    points: {},
    affordances: grip === undefined ? [] : [grip],
  };
}

// A ball's grip sits at its centre with the diameter as its aperture.
const grip: IAutoMovieAffordance = {
  id: "grip",
  kind: "handle",
  frame: { translation: { x: 0, y: 0.05, z: 0 }, rotation: IDENTITY, scale: ONE },
  extent: null,
  grip: "power",
  aperture: 0.22,
};

test("reads a ball's radius as half its grip aperture", () => {
  assert.equal(requireMotionValue(preparePlaced(ball(grip), "ball")).radius, 0.11);
});

test("reads the centre at the grip's point in the ball's displayed frame", () => {
  // A quarter turn about +z maps the grip's (0, 0.05, 0) to (-0.05, 0, 0).
  const read: IBall = requireMotionValue(preparePlaced(ball(grip), "ball")).read({
    position: { x: 0.2, y: 0.11, z: 0.4 },
    rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
  });
  assert.ok(Math.abs(read.centre.x - 0.15) < 1e-12);
  assert.ok(Math.abs(read.centre.y - 0.11) < 1e-12);
  assert.ok(Math.abs(read.centre.z - 0.4) < 1e-12);
  assert.equal(read.radius, 0.11);
});

test("refuses a prop with no grip or no aperture on its grip", () => {
  for (const invalid of [undefined, { ...grip, aperture: undefined }, { ...grip, aperture: 0 }]) {
    const result: ReturnType<typeof preparePlaced> = preparePlaced(ball(invalid), "ball", 3);
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([finding.kind, finding.axis, finding.value], ["affordance", "ball", "ball"]);
    assert.equal(finding.location?.filmTime, 3);
  }
});
