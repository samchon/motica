import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareMotionTravel } from "./prepareMotionTravel";

// Speed 2 m/s over [0, 1], then 0.5 m/s over [1, 3]: 2 m, then 1 m more.
const prepared = prepareMotionTravel([
  { start: 0, end: 1, speed: 2 },
  { start: 1, end: 3, speed: 0.5 },
]);

function window(start: number, end: number) {
  assert.ok(prepared.success);
  const result = prepared.value.prepareWindow({ start, end });
  assert.ok(result.success);
  return result.value;
}

describe("prepareMotionTravel", () => {
  test("covers the spans' interval and refuses what the spans refuse", () => {
    assert.ok(prepared.success);
    assert.deepEqual(prepared.value.interval, { start: 0, end: 3 });
    const gap = prepareMotionTravel([{ start: 0, end: 1, speed: 1 }, { start: 2, end: 3, speed: 1 }]);
    assert.ok(!gap.success && gap.axis === "bounds[1].start");
  });

  test("integrates speed exactly across the knot", () => {
    const whole = window(0, 3);
    assert.equal(whole.travel(0, 3), 3);
    assert.equal(whole.travel(0.5, 2), 0.5 * 2 + 1 * 0.5);
    assert.equal(whole.travel(1, 1), 0);
    assert.equal(whole.travel(2, 1), undefined);
  });

  test("advances by a distance to the exact time it is covered", () => {
    const whole = window(0, 3);
    assert.equal(whole.advance(0, 1), 0.5);
    assert.equal(whole.advance(0, 2), 1);
    assert.equal(whole.advance(0, 2.5), 2);
    assert.equal(whole.advance(0.5, 0), 0.5);
    assert.equal(whole.advance(0, 3.5), Infinity);
    assert.equal(whole.advance(0, Infinity), Infinity);
  });

  test("bounds a window's speed by the spans it touches", () => {
    assert.equal(window(0, 3).speed, 2);
    assert.equal(window(0.25, 1).speed, 2);
    assert.equal(window(1, 2).speed, 0.5);
    assert.equal(window(1.5, 1.5).speed, 0.5);
  });

  test("refuses a window outside the coverage", () => {
    assert.ok(prepared.success);
    const early = prepared.value.prepareWindow({ start: -0.5, end: 1 });
    assert.ok(!early.success);
    assert.deepEqual(early.errors.map(({ path, value }) => [path, value]), [["$input.interval.start", -0.5]]);
    const late = prepared.value.prepareWindow({ start: 1, end: 3.5 });
    assert.ok(!late.success);
    assert.deepEqual(late.errors.map(({ path, value }) => [path, value]), [["$input.interval.end", 3.5]]);
    const reversed = prepared.value.prepareWindow({ start: 2, end: 1 });
    assert.ok(!reversed.success);
    assert.deepEqual(reversed.errors.map(({ path, value }) => [path, value]), [["$input.interval.end", 1]]);
  });

  test("reads no travel or advance outside the window", () => {
    const part = window(1, 2);
    assert.equal(part.travel(0.5, 1.5), undefined);
    assert.equal(part.advance(2.5, 0.1), undefined);
    assert.equal(part.advance(1, 1), Infinity);
  });
});
