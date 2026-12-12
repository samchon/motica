import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieViewAxis, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";


import { runs } from "./runs";

void test("dates each straight segment of an unturned path", (): void => {
  assert.deepEqual(
    runs(
      [
        [0, 0, 0],
        [4, 0, 0],
        [10, 0, 0],
      ],
      [0],
    ),
    {
      success: true,
      value: [
        { from: 0, to: 4, start: 0, end: 4 },
        { from: 0, to: 6, start: 4, end: 10 },
      ],
    },
  );
});

void test("splits a turned corner's setback between its two segments", (): void => {
  const result: IAutoMovieResult<IAutoMovieViewAxis.IRun[], IAutoMovieGeometryError, null> = runs(
    [
      [0, 0, 0],
      [10, 0, 0],
      [10, 10, 0],
    ],
    [1],
  );
  assert.ok(result.success);
  const [first, second] = result.value as [IAutoMovieViewAxis.IRun, IAutoMovieViewAxis.IRun];
  assert.ok(Math.abs(first.to + second.from - 10) < 1e-12);
  assert.ok(Math.abs(second.start - (first.end + 2)) < 1e-12);
  assert.ok(Math.abs(second.end - second.start - (second.to - second.from)) < 1e-12);
});

void test("returns the path's diagnostic", (): void => {
  assert.deepEqual(readGeometryRefusal(runs([[0, 0, 0]], [])), "1 centres, at least two needed");
});
