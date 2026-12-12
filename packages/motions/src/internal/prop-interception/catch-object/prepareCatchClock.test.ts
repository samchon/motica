import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError } from "@automovie/interface";

import { prepareCatchClock } from "./prepareCatchClock";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

/** Whether two seconds agree to within rounding. */
function near(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) < 1e-12;
}

test("places reach, prepare, contact, secured and held around the contact", () => {
  // Contact 1 s, travel 0.5 s at tempo 1: reach 0.5, prepare 0.1 s before
  // contact, secured after the 0.15 s give, held 0.4 s later, 0.6 s to end.
  const clock = requireMotionValue(prepareCatchClock(1, 0.5, 1, "thrower", 0.15));
  const expected: readonly [string, number][] = [
    ["reach", 0.5],
    ["prepare", 0.9],
    ["contact", 1],
    ["secured", 1.15],
    ["held", 1.55],
  ];
  for (const [name, time] of expected)
    assert.ok(near(clock.time(name), time), `${name} at ${clock.time(name)} s`);
  assert.ok(near(clock.end, 2.15));
});

test("scales the moving spans by the tempo and keeps the lead and final hold in seconds", () => {
  const clock = requireMotionValue(prepareCatchClock(2, 0.5, 2, "thrower", 0.15));
  assert.ok(near(clock.time("reach"), 1));
  assert.ok(near(clock.time("prepare"), 1.9));
  assert.ok(near(clock.time("secured"), 2.3));
  assert.ok(near(clock.time("held"), 3.1));
  assert.ok(near(clock.end, 3.7));
});

test("starts the reach at zero when the travel exceeds the time before contact", () => {
  const clock = requireMotionValue(prepareCatchClock(0.3, 1, 1, "thrower", 0.15));
  assert.equal(clock.time("reach"), 0);
  assert.ok(near(clock.time("prepare"), 0.2));
});

test("reports each phase outside the available catch clock", (): void => {
  const declined: ReturnType<typeof prepareCatchClock> =
    prepareCatchClock(1, 0.5, 1, "thrower", -2);
  assert.equal(declined.success, false);
  assert.equal(declined.value, null);
  assert.deepEqual(declined.errors.map((error: IAutoMovieMotionError): string => error.axis), [
    "end", "instants[3].time", "instants[4].time",
  ]);
});

test("refuses a catch that starts less than 0.1 s before the object arrives", () => {
  const declined = prepareCatchClock(0.05, 0.5, 1, "thrower", 0.15);
  const finding = readMotionFinding(declined);
  assert.equal(declined.value, null);
  assert.ok(finding.reason.includes("0.05 s too late to prepare"));
  assert.equal(finding.value, "thrower");
});
