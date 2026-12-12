
import assert from "node:assert/strict";
import { test } from "vitest";
import { motionClockResult } from "./motionClockResult";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { motionClock } from "./motionClock";

test("queries ordered instants with ordinary or prototype-like names", () => {
  const clock = motionClock(4, [
    { name: "close", time: 3 },
    { name: "__proto__", time: 1 },
    { name: "constructor", time: 1 },
    { name: "nearEnd", time: 4 + 5e-10 },
  ]);
  assert.deepEqual(clock.events(), [
    { name: "__proto__", time: 1 },
    { name: "constructor", time: 1 },
    { name: "close", time: 3 },
    { name: "nearEnd", time: 4 },
  ]);
  assert.deepEqual(
    ["close", "start", "nearEnd", "__proto__", "end", "constructor"].map(clock.time),
    [3, 0, 4, 1, 4, 1],
  );
  assert.equal(clock.linear("__proto__", "constructor")(1), 1);
  assert.equal(clock.ratio("__proto__", "close")(2), 0.5);
});

test("reads the same owned record after a legitimate rename or time change", () => {
  const given = { name: "take", time: 1 };
  const clock = motionClock(3, [given]);
  const instant = clock.instants[0]!;
  assert.notEqual(instant, given);
  instant.time = 2;
  assert.equal(clock.time("take"), 2);
  instant.name = "release";
  assert.equal(clock.time("release"), 2);
  assert.throws(() => clock.time("take"), /^Error: The clock has no instant "take"$/);
  assert.deepEqual(clock.events(), [{ name: "release", time: 2 }]);
});

test("reports the first invalid instant and still reserves the clock boundaries", (): void => {
  const reserved: ReturnType<typeof motionClockResult> = motionClockResult(1, [{ name: "end", time: -1 }]);
  assert.equal(reserved.value, null);
  assert.equal(readMotionFinding(reserved).reason, 'A clock names "end" once');
  const early: ReturnType<typeof motionClockResult> = motionClockResult(1, [{ name: "early", time: -1 }, { name: "end", time: 0 }]);
  assert.equal(early.value, null);
  assert.equal(readMotionFinding(early).reason, 'The instant "early" lies outside the clock\'s duration');
});

test("clamps uniform and minimum-jerk progress outside a window and eases inside", () => {
  // From 2 s to 6 s: u = (t − 2)/4, progress 10u³ − 15u⁴ + 6u⁵ and its speed
  // 30u²(1 − u)²/4.
  const clock = motionClock(8, [
    { name: "open", time: 2 },
    { name: "close", time: 6 },
  ]);
  const linear = clock.linear("open", "close");
  const ratio = clock.ratio("open", "close");
  assert.deepEqual([1, 2, 6, 8].map(linear), [0, 0, 1, 1]);
  assert.deepEqual([1, 2, 6, 8].map(ratio), [0, 0, 1, 1]);
  assert.equal(linear(3), 0.25);
  assert.equal(ratio(3), 53 / 512);
  assert.equal(ratio(4), 0.5);
  const step: number = 1e-5;
  const slope: number = (ratio(3 + step) - ratio(3 - step)) / (2 * step);
  assert.ok(Math.abs(slope - (30 * 0.25 ** 2 * 0.75 ** 2) / 4) < 1e-8);
});

test("closes a window of no length on its instant", () => {
  const clock = motionClock(8, [{ name: "open", time: 2 }]);
  const point = clock.linear("open", "open");
  assert.deepEqual([1, 2, 3].map(point), [0, 1, 1]);
});

test("rises an envelope over one window and falls over a later one", () => {
  // A 2 s clock with a at 0.5 s and b at 1.5 s: rising to a, falling from b.
  const clock = motionClock(2, [
    { name: "a", time: 0.5 },
    { name: "b", time: 1.5 },
  ]);
  const envelope = clock.envelope(["start", "a"], ["b", "end"]);
  assert.equal(envelope(0), 0);
  assert.equal(envelope(1), 1);
  assert.equal(envelope(1.75), 0.5);
  assert.equal(envelope(2), 0);
});

test("keeps every independent clock error in input order with the authored placement", () => {
  const result: ReturnType<typeof motionClockResult> = motionClockResult(0, [
    { name: "start", time: -1 },
    { name: "beat", time: 0 },
    { name: "beat", time: 0 },
  ], 5);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map(({ axis, location }: typeof result.errors[number]): readonly [string, number | undefined] =>
    [axis, location?.filmTime]), [
    ["end", 5],
    ["instants[0].name", 5],
    ["instants[0].time", 5],
    ["instants[2].name", 5],
  ]);
});
