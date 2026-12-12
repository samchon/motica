import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieConstructionParallelAxis, IAutoMovieViewAxis, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";


import { from } from "./from";

const near = (actual: readonly number[], expected: readonly number[]): boolean =>
  actual.every((value: number, index: number): boolean => Math.abs(value - expected[index]!) < 1e-9);
const line = (start: number, end: number) => ({
  knots: [
    { site: "a", station: 0, value: start },
    { site: "b", station: 1, value: end },
  ],
});
const declaration = (u: { x: number; y: number; z: number }): IAutoMovieConstructionParallelAxis => ({
  type: "parallel",
  origin: { x: line(0, 1), y: line(2, 2), z: line(3, 3) },
  u,
  v: { x: 0, y: 0, z: 1 },
});

void test("reads the metre declaration in millimetres and keeps it for serialization", (): void => {
  const source: IAutoMovieConstructionParallelAxis = declaration({ x: 1, y: 0, z: 0 });
  const result: IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> = from(source);
  assert.ok(result.success);
  assert.ok(near(result.value.at(500).origin, [500, 2000, 3000]));
  assert.deepEqual(result.value.parallel, source);
  assert.notEqual(result.value.parallel, source);
});

void test("returns the refusal of an inadmissible declaration", (): void => {
  assert.deepEqual(readGeometryRefusal(from(declaration({ x: 0, y: 0, z: 1 }))), "parallel chart directions must be unit and perpendicular");
});
