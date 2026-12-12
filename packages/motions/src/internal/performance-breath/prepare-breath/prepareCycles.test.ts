
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { admitExertion } from "./admitExertion";
import { prepareCycles } from "./prepareCycles";
import { prepareExertion } from "./prepareExertion";

test("counts breaths at the resting rate from the seeded phase", () => {
  const cycles: ReturnType<typeof prepareCycles> = prepareCycles(15, 0.25, prepareExertion([]));
  // Fifteen a minute is one every four seconds.
  assert.equal(cycles.at(0), 0.25);
  assert.equal(cycles.at(8), 2.25);
});

test("inverts the count to the second it is reached", () => {
  const cycles: ReturnType<typeof prepareCycles> = prepareCycles(12, 0.5, prepareExertion(requireMotionValue(admitExertion([{ level: 1, start: 20, end: 90 }]))));
  for (const count of [1, 3, 10.42, 40])
    assert.ok(Math.abs(cycles.at(cycles.time(count)) - count) < 1e-6, `count ${count}`);
});

test("breathes faster under exertion", () => {
  const rested: ReturnType<typeof prepareCycles> = prepareCycles(15, 0, prepareExertion([]));
  const exerted: ReturnType<typeof prepareCycles> = prepareCycles(15, 0, prepareExertion(requireMotionValue(admitExertion([{ level: 1, end: 1000 }]))));
  // A bout under way at full level breathes at 43 a minute.
  assert.ok(Math.abs(exerted.at(60) - 43) < 1e-9);
  assert.ok(exerted.at(60) > rested.at(60));
});
