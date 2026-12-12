import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieLoftSectionFrame, IAutoMovieViewAxis, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";


import { jointed } from "./jointed";

void test("starts the chart axis at up made square to the first segment", (): void => {
  const result: IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> = jointed(
    [
      [0, 0, 0],
      [0, 5, 0],
    ],
    [],
    [0, 1, 2],
  );
  assert.ok(result.success);
  const frame: IAutoMovieLoftSectionFrame = result.value.at(2);
  assert.deepEqual(frame.origin, [0, 2, 0]);
  assert.deepEqual(frame.u, [0, 0, 1]);
  assert.deepEqual(frame.v, [-1, 0, 0]);
});

void test("refuses a zero up and an up along the first segment", (): void => {
  const centres: [number, number, number][] = [
    [0, 0, 0],
    [0, 5, 0],
  ];
  assert.deepEqual(readGeometryRefusal(jointed(centres, [], [0, 0, 0])), "up is not a nonzero direction");
  const along: IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> = jointed(centres, [], [0, 3, 0]);
  if (along.success) assert.fail("an up along the first segment is admitted");
  assert.match(readGeometryFailureReason(along), /up relative normal projection 0 must exceed 1e-9/);
});

void test("returns the path's diagnostic", (): void => {
  assert.deepEqual(readGeometryRefusal(jointed([[0, 0, 0]], [], [0, 0, 1])), "1 centres, at least two needed");
});
