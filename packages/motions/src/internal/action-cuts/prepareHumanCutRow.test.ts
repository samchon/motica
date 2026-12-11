import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanCut } from "@automovie/interface";

import { prepareHumanCutRow } from "./prepareHumanCutRow";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const walk: IAutoMovieMotionHumanCut.IRow = {
  target: "walk",
  window: { start: 0.6, end: 1 },
};

/** Assert the first finding and its feasible range. */
function refuses(
  result: ReturnType<typeof prepareHumanCutRow>,
  axis: string,
  minimum: number,
  maximum: number | null,
): void {
  assert.equal(result.value, null);
  assert.partialDeepStrictEqual(readMotionFinding(result), {
    kind: "parameter", axis, feasible: { kind: "range", minimum, maximum },
  });
}

describe("prepareHumanCutRow", (): void => {
  test("drops the target, defaults the kind and entry, and copies only given fields", (): void => {
    assert.deepEqual(requireMotionValue(prepareHumanCutRow(walk)), {
      window: { start: 0.6, end: 1 },
      kind: "inertialize",
      entry: 0,
    });
    assert.deepEqual(
      requireMotionValue(prepareHumanCutRow({
        ...walk,
        kind: "phase",
        entry: "plant",
        keep: ["stanceFoot"],
        blend: 0.15,
        marker: "plant",
      })),
      {
        window: { start: 0.6, end: 1 },
        kind: "phase",
        entry: "plant",
        keep: ["stanceFoot"],
        blend: 0.15,
        marker: "plant",
      },
    );
  });

  test("opens each named window where its name says and keeps it open to the end", (): void => {
    const cases: [IAutoMovieMotionHumanCut.Window, number | string][] = [
      ["anytime", 0],
      ["fromStroke", "stroke"],
      ["fromStrokeEnd", "strokeEnd"],
      ["fromRelax", "relax"],
    ];
    for (const [window, start] of cases)
      assert.deepEqual(requireMotionValue(prepareHumanCutRow({ target: "any", window })).window, {
        start,
        end: 1,
      });
  });

  test("reads a named blend as seconds, a reflex shorter than a deliberate change", (): void => {
    const reflex: number | undefined = requireMotionValue(prepareHumanCutRow({ ...walk, blend: "reflex" })).blend;
    const deliberate: number | undefined = requireMotionValue(prepareHumanCutRow({ ...walk, blend: "deliberate" })).blend;
    assert.ok(reflex !== undefined && deliberate !== undefined);
    assert.ok(0 < reflex && reflex < deliberate);
  });

  test("admits closed share bounds, event names and a zero blend", (): void => {
    for (const row of [
      { ...walk, window: { start: 0, end: 0 }, entry: 1, blend: 0 },
      { ...walk, window: { start: 1, end: 1 }, entry: 0 },
      // A named bound has no order against a share.
      { ...walk, window: { start: "release", end: 0.25 }, entry: "catch" },
    ])
      requireMotionValue(prepareHumanCutRow(row));
  });

  test("refuses each bad field on its own axis with its feasible range", (): void => {
    const cases: [IAutoMovieMotionHumanCut.IRow, string, number, number | null][] = [
      [{ ...walk, window: { start: -0.1, end: 1 } }, "window.start", 0, 1],
      [{ ...walk, window: { start: 0.5, end: 1.2 } }, "window.end", 0, 1],
      [{ ...walk, window: { start: 0.8, end: 0.4 } }, "window.end", 0.8, 1],
      [{ ...walk, entry: -0.1 }, "entry", 0, 1],
      [{ ...walk, entry: 1.5 }, "entry", 0, 1],
      [{ ...walk, blend: -1 }, "blend", 0, null],
    ];
    for (const [row, axis, minimum, maximum] of cases)
      refuses(prepareHumanCutRow(row), axis, minimum, maximum);
  });

  test("refuses the first bad field: shares, then the reversed window, then the blend", (): void => {
    const cases: [IAutoMovieMotionHumanCut.IRow, string, number, number | null][] = [
      [{ ...walk, window: { start: 2, end: 3 }, entry: 2 }, "window.start", 0, 1],
      [{ ...walk, window: { start: 0.5, end: 0.25 }, entry: 2 }, "entry", 0, 1],
      [{ ...walk, window: { start: 0.5, end: 0.25 }, blend: -1 }, "window.end", 0.5, 1],
    ];
    for (const [row, axis, minimum, maximum] of cases)
      refuses(prepareHumanCutRow(row), axis, minimum, maximum);
  });
});
