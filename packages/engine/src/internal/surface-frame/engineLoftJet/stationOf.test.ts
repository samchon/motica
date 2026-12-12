import assert from "node:assert/strict";
import { test } from "vitest";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieLoftChain } from "@automovie/interface";


import type { IStation } from "./IStation";
import { stationOf } from "./stationOf";

const FRAME = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1] };
const STILL = { origin: [0, 0, 0], u: [0, 0, 0], v: [0, 0, 0] };
const near = (actual: readonly number[], expected: readonly number[]): boolean =>
  actual.length === expected.length && actual.every((value: number, index: number): boolean => Math.abs(value - expected[index]!) < 1e-12);

const layer = (y: number, coefficients: number[], fields: object = {}): IAutoMovieLoftChain.ILayer =>
  ({
    y,
    coefficients,
    slopes: [0, 0, 0, 0],
    curvatures: [0, 0, 0, 0],
    frame: FRAME,
    frameSlopes: STILL,
    frameCurvatures: STILL,
    ...fields,
  }) as unknown as IAutoMovieLoftChain.ILayer;
const chain = (basis: string, a: IAutoMovieLoftChain.ILayer, b: IAutoMovieLoftChain.ILayer): IAutoMovieLoftChain =>
  ({ name: "c", basis, order: 2, layers: [a, b] }) as unknown as IAutoMovieLoftChain;

void test("prepares lazy spline controls with unfilled rows and the layer plane", (): void => {
  const a: IAutoMovieLoftChain.ILayer = layer(0, [1, 2, 3, 4]);
  const station: IStation = requireGeometryValue(stationOf(chain("spline", a, layer(2, [5, 6, 7, 8])), 0));
  assert.equal(station.native, null);
  assert.equal(station.controls!.a.value, a.coefficients);
  assert.deepEqual([...station.filled!], [0, 0]);
  assert.equal(station.controls!.c[0]!.length, 4);
  assert.equal(station.controls!.c[0]![0], undefined);
  assert.ok(near(station.f[0]!, [0, 0, 0, 1, 0, 0, 0, 0, 1]));
  assert.equal(station.lift, undefined);
});

void test("combines eager controls at each end of the interval", (): void => {
  const source: IAutoMovieLoftChain = chain("harmonic", layer(0, [1, 2, 3, 4]), layer(2, [5, 6, 7, 8]));
  const low: IStation = requireGeometryValue(stationOf(source, 0));
  const high: IStation = requireGeometryValue(stationOf(source, 2));
  assert.equal(low.filled, undefined);
  assert.ok(near(low.controls!.c[0]!, [1, 2, 3, 4]));
  assert.ok(near(high.controls!.c[0]!, [5, 6, 7, 8]));
});

void test("prepares a cubic lift along w = v x u with zero slopes for absent rows", (): void => {
  const station: IStation = requireGeometryValue(stationOf(
    chain("spline", layer(0, [1, 2, 3, 4], { lift: [1, 1] }), layer(2, [5, 6, 7, 8], { lift: [3, 3] })),
    1,
  ));
  assert.deepEqual(station.lift!.a.value, [1, 1]);
  assert.deepEqual(station.lift!.a.slope, [0, 0]);
  assert.equal("curvature" in station.lift!.a, false);
  assert.ok(near(station.lift!.directions[0]!, [0, 1, 0]));
  assert.ok(near(station.lift!.directions[1]!, [0, 0, 0]));
});
