import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieLoftChain, IAutoMovieViewAxis } from "@automovie/interface";


import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { owner } from "./owner";

const FRAME = { origin: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] };
const axis = (): IAutoMovieViewAxis.IAxis => ({ at: () => FRAME, jet: () => null }) as unknown as IAutoMovieViewAxis.IAxis;
const layer = (source?: IAutoMovieViewAxis.IAxis, station: number = 1): IAutoMovieLoftChain.ILayer =>
  ({
    y: 1,
    frame: FRAME,
    ...(source === undefined ? {} : { frameSource: { axis: source, station, frame: FRAME, jet: null } }),
  }) as unknown as IAutoMovieLoftChain.ILayer;

void test("returns the axis both layers retain", (): void => {
  const shared: IAutoMovieViewAxis.IAxis = axis();
  assert.equal(requireGeometryValue(owner(layer(shared), layer(shared))), shared);
});

void test("returns null at a mixed-source or unsourced span", (): void => {
  assert.equal(requireGeometryValue(owner(layer(axis()), layer(axis()))), null);
  assert.equal(requireGeometryValue(owner(layer(axis()), layer())), null);
  assert.equal(requireGeometryValue(owner(layer(), layer())), null);
});

void test("refuses a retained source that differs from its layer", (): void => {
  const shared: IAutoMovieViewAxis.IAxis = axis();
  assert.match(readGeometryRefusal(owner(layer(shared), layer(shared, 2))), /Retained frame source at station 1/);
});
