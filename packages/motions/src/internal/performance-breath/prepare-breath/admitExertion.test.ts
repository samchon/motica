import assert from "node:assert/strict";
import { test } from "vitest";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { admitExertion } from "./admitExertion";

test("ramps a bout's drive root over a minute, holds it, and recovers over its recovery", () => {
  const [bout] = requireMotionValue(admitExertion([{ level: 0.125, start: 10, end: 100, recovery: 20 }]));
  assert.deepEqual([bout!.start, bout!.end, bout!.recovery], [10, 100, 20]);
  // The drive root peaks at the cube root of the level, 0.5.
  assert.equal(bout!.drive(0), 0);
  assert.equal(bout!.drive(40), 0.5 * 0.5);
  assert.equal(bout!.drive(70), 0.5);
  assert.equal(bout!.drive(110), 0.5 * 0.5);
  assert.equal(bout!.drive(130), 0);
});

test("starts an open bout before the film and recovers over a minute by default", () => {
  const [bout] = requireMotionValue(admitExertion([{ level: 1, end: 30 }]));
  assert.equal(bout!.start, -Infinity);
  assert.equal(bout!.recovery, 60);
  assert.equal(bout!.drive(-1e9), 1);
  assert.equal(bout!.drive(60), 0.5);
});

test("refuses a level outside 0 to 1, a non-positive recovery and an end before the start", () => {
  assert.equal(admitExertion([{ level: 1.5, end: 1 }]).success, false);
  assert.equal(admitExertion([{ level: 0.5, end: 1, recovery: 0 }]).success, false);
  assert.equal(admitExertion([{ level: 0.5, start: 2, end: 1 }]).success, false);
  assert.equal(requireMotionValue(admitExertion([{ level: 0.5, start: 1, end: 1 }])).length, 1);
});
