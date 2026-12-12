import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidCycle } from "@automovie/interface";

import { solidCyclePiece } from "./solidCyclePiece";

const exact: IAutoMovieSolidCycle.IExact = {
  count: 4,
  across: () => ({ success: true, value: { u: 0, v: 0 } }),
};
const chart: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];

describe("solidCyclePiece", () => {
  test("reads an explicit segment and reverses its sense on request", () => {
    const segment: IAutoMovieSolidCycle.IExactSegment = { exact, sense: 1 };
    const cycle = { kind: "hole" as const, chart, segments: [null, segment, null, null] };
    assert.equal(solidCyclePiece(cycle, 1), segment);
    assert.equal(solidCyclePiece(cycle, 0), null);
    assert.equal(solidCyclePiece(cycle, 7), null);
    assert.deepEqual(solidCyclePiece(cycle, 1, true), { exact, sense: -1 });
  });

  test("derives a whole exact boundary's segment with the cycle's removed side", () => {
    assert.deepEqual(solidCyclePiece({ kind: "hole", chart, exact }, 2), { exact, sense: 1 });
    assert.deepEqual(solidCyclePiece({ kind: "island", chart, exact }, 2, true), { exact, sense: 1 });
  });

  test("reads nothing when the exact boundary covers other chords", () => {
    assert.equal(solidCyclePiece({ kind: "hole", chart, exact: { ...exact, count: 3 } }, 0), null);
    assert.equal(solidCyclePiece({ kind: "hole", chart }, 0), null);
  });
});
