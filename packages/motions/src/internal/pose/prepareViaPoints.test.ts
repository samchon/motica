
import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareViaPoints } from "./prepareViaPoints";
import type { IViaPoints } from "./IViaPoints";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("keeps each coordinate between its stops and passes both keys exactly", () => {
  const { at }: IViaPoints = requireMotionValue(prepareViaPoints([2, 6], [[0, 12], [8, -4]], ["stop", "stop"]));
  assert.deepEqual(at(1), [0, 12]);
  assert.deepEqual(at(2), [0, 12]);
  assert.deepEqual(at(4), [4, 4]);
  assert.deepEqual(at(6), [8, -4]);
  assert.deepEqual(at(7), [8, -4]);
  // Between two rests, 10u³ − 15u⁴ + 6u⁵ advances 53/512 at quarter time.
  assert.deepEqual(at(3), [0.828125, 10.34375]);
  assert.deepEqual(at(5), [7.171875, -2.34375]);
  assert.deepEqual(at(3), [0.828125, 10.34375]);
});

test("keeps a fast rise onto a slow one between its keys through the passing key", () => {
  // A rise of 30 over 0.6 s, then of 0.1 over 0.9 s: a spline through the
  // passing key overshoots unless its tangent there is limited.
  const { at }: IViaPoints = requireMotionValue(prepareViaPoints([0, 0.6, 1.5], [[0], [30], [30.1]], ["stop", "pass", "stop"]));
  let least: number = Infinity;
  let most: number = -Infinity;
  for (let k: number = 0; k <= 1500; ++k) {
    const [value] = at(k / 1000);
    least = Math.min(least, value!);
    most = Math.max(most, value!);
  }
  assert.ok(least >= 0 && most <= 30.1);
  assert.deepEqual(at(0.6), [30]);
  assert.deepEqual(at(1.5), [30.1]);
});
