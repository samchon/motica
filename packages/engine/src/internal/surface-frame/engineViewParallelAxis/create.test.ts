import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieViewAxis, IAutoMovieViewAxisJet, IAutoMovieViewParallelAxis, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";


import { create } from "./create";

const near = (actual: readonly number[], expected: readonly number[]): boolean =>
  actual.every((value: number, index: number): boolean => Math.abs(value - expected[index]!) < 1e-12);
const line = (from: number, to: number) => ({
  knots: [
    { site: "a", station: 0, value: from },
    { site: "b", station: 10, value: to },
  ],
});
// x runs from 0 to 10 over the stations; y and z stay at 2 and 3.
const origin = (): IAutoMovieViewParallelAxis.IOrigin => ({ x: line(0, 10), y: line(2, 2), z: line(3, 3) });

void test("reads fixed planes whose origin follows the coordinate curves", (): void => {
  const result: IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> = create(origin(), [1, 0, 0], [0, 0, 1]);
  assert.ok(result.success);
  const frame = result.value.at(5);
  assert.ok(near(frame.origin, [5, 2, 3]));
  assert.deepEqual(frame.u, [1, 0, 0]);
  assert.deepEqual(frame.v, [0, 0, 1]);
});

void test("differentiates only the origin", (): void => {
  const result: IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> = create(origin(), [1, 0, 0], [0, 0, 1]);
  assert.ok(result.success);
  const jet: IAutoMovieViewAxisJet.IJet | null = result.value.jet!(5);
  assert.ok(near(jet!.first.origin, [1, 0, 0]));
  assert.ok(near(jet!.second.origin, [0, 0, 0]));
  assert.deepEqual(jet!.first.u, [0, 0, 0]);
});

void test("refuses chart directions that are not unit and perpendicular", (): void => {
  const reason = refuseGeometry("surface", "parallel chart directions must be unit and perpendicular");
  assert.deepEqual(create(origin(), [2, 0, 0], [0, 0, 1]), reason);
  assert.deepEqual(create(origin(), [1, 0, 0], [Math.SQRT1_2, 0, Math.SQRT1_2]), reason);
});

void test("refuses an origin curve with its coordinate and diagnostic", (): void => {
  const broken: IAutoMovieViewParallelAxis.IOrigin = { ...origin(), y: { knots: [{ site: "a", station: 0, value: 2 }] } };
  assert.deepEqual(readGeometryRefusal(create(broken, [1, 0, 0], [0, 0, 1])), "parallel origin y: knots a@0=2 are not at least two values by strictly increasing station");
});
