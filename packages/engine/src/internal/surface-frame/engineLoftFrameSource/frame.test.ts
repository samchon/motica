import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieLoftChain, IAutoMovieLoftSectionFrame, IAutoMovieViewAxis } from "@automovie/interface";


import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { frame } from "./frame";

const frameAt = (y: number): IAutoMovieLoftSectionFrame => ({ origin: [0, y, 0], u: [1, 0, 0], v: [0, 0, 1] });
const STILL: IAutoMovieLoftSectionFrame = { origin: [0, 0, 0], u: [0, 0, 0], v: [0, 0, 0] };
const chain = (layers: object[]): IAutoMovieLoftChain => ({ name: "c", layers }) as unknown as IAutoMovieLoftChain;
const near = (actual: IAutoMovieLoftSectionFrame, expected: IAutoMovieLoftSectionFrame): boolean =>
  (["origin", "u", "v"] as const).every((key): boolean =>
    actual[key].every((value: number, index: number): boolean => Math.abs(value - expected[key][index]!) < 1e-12),
  );

void test("reads a common source axis at the station", (): void => {
  const axis = { at: (y: number): IAutoMovieLoftSectionFrame => frameAt(10 * y), jet: (): null => null } as unknown as IAutoMovieViewAxis.IAxis;
  const layer = (y: number): object => ({ y, frame: frameAt(y), frameSource: { axis, station: y, frame: frameAt(y), jet: null } });
  assert.deepEqual(requireGeometryValue(frame(chain([layer(0), layer(2)]), 1, 0, 1)), frameAt(10));
});

void test("interpolates framed layers by the station Hermite", (): void => {
  const layer = (y: number): object => ({ y, frame: frameAt(y), frameSlopes: STILL, frameCurvatures: STILL });
  const layers: object[] = [layer(0), layer(2)];
  assert.ok(near(requireGeometryValue(frame(chain(layers), 0, 0, 1)), frameAt(0)));
  assert.ok(near(requireGeometryValue(frame(chain(layers), 1, 0, 1)), frameAt(1)));
});

void test("reads the horizontal frame where no layer near the span is framed", (): void => {
  assert.deepEqual(requireGeometryValue(frame(chain([{ y: 0 }, { y: 2 }]), 1.5, 0, 1)), frameAt(1.5));
});

void test("starts an unframed span next to a framed neighbour at its lower layer's horizontal frame", (): void => {
  const tilted: IAutoMovieLoftSectionFrame = { origin: [0, 3, 0], u: [0, 0, -1], v: [1, 0, 0] };
  const layers: object[] = [{ y: 0 }, { y: 2 }, { y: 3, frame: tilted }];
  assert.ok(near(requireGeometryValue(frame(chain(layers), 0, 0, 1)), frameAt(0)));
});
