import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieHumanSide } from "@automovie/interface";

import { prepareBaseRopeStations } from "./prepareBaseRopeStations";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** Binary64 rounding of a few stride sums at these magnitudes. */
const ROUNDING: number = 1e-12;

/**
 * Replay the stations onto two hands that start a stride apart, the right
 * one at `upper`, and return each move's hand and the hands after it.
 */
function replay(
  upper: number,
  stride: number,
  rise: number,
): { moves: readonly AutoMovieHumanSide[]; hands: Record<AutoMovieHumanSide, number>[] } {
  const hands: Record<AutoMovieHumanSide, number> = { left: upper - stride, right: upper };
  const after: Record<AutoMovieHumanSide, number>[] = [];
  const moves: AutoMovieHumanSide[] = [];
  for (const { side, height } of requireMotionValue(prepareBaseRopeStations(upper, stride, rise))) {
    // Every move travels the way of the rise, and never past the course.
    assert.ok(Math.sign(rise) * (height - hands[side]) > 0, `${side} moves toward the rise`);
    assert.ok(height <= Math.max(upper, upper + rise) + ROUNDING);
    assert.ok(height >= Math.min(upper - stride, upper - stride + rise) - ROUNDING);
    hands[side] = height;
    moves.push(side);
    after.push({ ...hands });
  }
  return { moves, hands: after };
}

test("passes the trailing hand a stride over the other for each whole stride", () => {
  // Two whole strides up: the left passes the right, then the right passes
  // the left, each landing one stride above the hand that holds.
  const { moves, hands } = replay(2, 0.25, 0.5);
  assert.deepEqual(moves, ["left", "right"]);
  assert.deepEqual(hands, [
    { left: 2.25, right: 2 },
    { left: 2.25, right: 2.5 },
  ]);
});

test("ends a fractional course with both hands advanced by exactly the rise", () => {
  for (const [stride, rise] of [
    [0.25, 0.125],
    [0.25, 0.375],
    [0.17, 0.42],
    [0.25, -0.375],
  ] as const) {
    const { hands } = replay(2, stride, rise);
    const last = hands.at(-1)!;
    // The pair ends a stride apart, shifted by the rise, so the next course
    // starts from the same spacing.
    assert.ok(Math.abs(Math.max(last.left, last.right) - (2 + rise)) <= ROUNDING, `${rise} upper`);
    assert.ok(Math.abs(Math.min(last.left, last.right) - (2 - stride + rise)) <= ROUNDING, `${rise} lower`);
    // Whole passes, then at most the two closing moves.
    assert.ok(hands.length <= Math.floor(Math.abs(rise) / stride) + 2);
  }
});

test("leads a descent with the lower hand and lays no station for no rise", () => {
  assert.deepEqual(replay(2, 0.25, -0.5).moves, ["right", "left"]);
  assert.deepEqual(requireMotionValue(prepareBaseRopeStations(2, 0.25, 0)), []);
});

test("refuses a stride that does not separate the hands", () => {
  for (const stride of [0, -0.25])
    assert.equal(readMotionFinding(prepareBaseRopeStations(2, stride, 0.5)).axis, "rope.step");
});
