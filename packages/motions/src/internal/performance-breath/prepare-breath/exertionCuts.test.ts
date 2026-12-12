
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { admitExertion } from "./admitExertion";
import { exertionCuts } from "./exertionCuts";

test("cuts at a bout's knots in time order", () => {
  const bouts: Parameters<typeof exertionCuts>[0] = requireMotionValue(admitExertion([{ level: 1, start: 0, end: 100, recovery: 30 }]));
  const cuts = exertionCuts(bouts, -Infinity, Infinity);
  for (const knot of [0, 60, 100, 130]) assert.ok(cuts.includes(knot), `knot ${knot}`);
  for (let i: number = 1; i < cuts.length; ++i) assert.ok(cuts[i]! >= cuts[i - 1]!);
});

test("adds the crossing where a later bout overtakes an earlier one", () => {
  // A light bout under way, then a full one from 50 s: its ramp crosses the
  // light root, the cube root of 1/8, where (t - 50) / 60 = 0.5, at 80 s.
  const bouts: Parameters<typeof exertionCuts>[0] = requireMotionValue(admitExertion([
    { level: 0.125, end: 1000 },
    { level: 1, start: 50, end: 1000 },
  ]));
  const cuts = exertionCuts(bouts, -Infinity, Infinity);
  assert.ok(cuts.some((t) => Math.abs(t - 80) < 1e-9), `cuts ${cuts.join(", ")}`);
});

test("keeps only the bounds and the knots strictly inside them", () => {
  const bouts: Parameters<typeof exertionCuts>[0] = requireMotionValue(admitExertion([{ level: 1, start: 0, end: 100, recovery: 30 }]));
  const cuts = exertionCuts(bouts, 50, 120);
  assert.equal(cuts[0], 50);
  assert.equal(cuts.at(-1), 120);
  for (const t of cuts) assert.ok(t >= 50 && t <= 120);
  assert.ok(cuts.includes(60) && cuts.includes(100));
});
