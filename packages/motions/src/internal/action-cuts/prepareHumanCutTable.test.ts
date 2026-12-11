import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanCut } from "@automovie/interface";

import { prepareHumanCutRow } from "./prepareHumanCutRow";
import { prepareHumanCutTable } from "./prepareHumanCutTable";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const walk: IAutoMovieMotionHumanCut.IRow = {
  target: "walk",
  window: { start: 0.6, end: 1 },
};
const named: IAutoMovieMotionHumanCut.IRow = {
  target: "any",
  window: { start: "release", end: "end" },
};

test("groups the rows by target in authored order and admits rows that do not overlap", (): void => {
  const early: IAutoMovieMotionHumanCut.IRow = {
    ...walk,
    window: { start: 0.2, end: 0.6 },
  };
  const stroke: IAutoMovieMotionHumanCut.IRow = {
    ...named,
    window: { start: "stroke", end: "end" },
  };
  assert.deepEqual(
    { ...requireMotionValue(prepareHumanCutTable({ rows: [walk, named, early, { ...walk, target: "run" }, stroke] })) },
    {
      walk: [requireMotionValue(prepareHumanCutRow(walk)), requireMotionValue(prepareHumanCutRow(early))],
      any: [requireMotionValue(prepareHumanCutRow(named)), requireMotionValue(prepareHumanCutRow(stroke))],
      run: [requireMotionValue(prepareHumanCutRow(walk))],
    },
  );
});

test("refuses the first row whose window overlaps an earlier row of its target", (): void => {
  const cases: [IAutoMovieMotionHumanCut.IRow[], string][] = [
    [[{ ...walk, window: { start: 0.2, end: 0.7 } }, walk], "rows[1]"],
    [[named, { ...named, entry: 0.5 }], "rows[1]"],
    [[walk, named, { ...walk, target: "run" }, { ...walk, window: { start: 0.9, end: 1 } }, walk], "rows[3]"],
  ];
  for (const [rows, axis] of cases)
    assert.partialDeepStrictEqual(readMotionFinding(prepareHumanCutTable({ rows })), {
      kind: "cut", axis,
    });
});

test("refuses a bad row by the row's own refusal before any overlap", (): void => {
  const result: ReturnType<typeof prepareHumanCutTable> =
    prepareHumanCutTable({ rows: [walk, { ...walk, blend: -1 }] });
  assert.partialDeepStrictEqual(readMotionFinding(result), {
    kind: "parameter", axis: "blend", path: "rows[1].blend",
  });
  assert.deepEqual(result.value?.walk, [requireMotionValue(prepareHumanCutRow(walk))]);
});

test("retains later independent cuts and indexes every finding in source order", (): void => {
  const result: ReturnType<typeof prepareHumanCutTable> = prepareHumanCutTable({
    rows: [walk, { ...walk, window: { start: -1, end: 2 }, entry: -1, blend: -1 }, walk, named],
  });
  assert.ok(!result.success);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.path), [
    "rows[1].window.start", "rows[1].window.end", "rows[1].entry", "rows[1].blend", "rows[2]",
  ]);
  assert.deepEqual(result.value?.walk, [requireMotionValue(prepareHumanCutRow(walk))]);
  assert.deepEqual(result.value?.any, [requireMotionValue(prepareHumanCutRow(named))]);
  assert.equal(prepareHumanCutTable({ rows: [{ ...walk, blend: -1 }] }).value, null);
});
