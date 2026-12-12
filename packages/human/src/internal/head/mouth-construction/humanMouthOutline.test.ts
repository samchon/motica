import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineViewOutline, AutoMovieEngineViewOutlineRead } from "@automovie/engine";
import type { IAutoMovieViewOutline, IAutoMovieViewPart } from "@automovie/interface";

import { humanMouthOutline } from "./humanMouthOutline";

/** A floor, a step and a shelf at even stations, closed by a rounded end on each side. */
const KNOTS: [number, number][] = [
  [0, 1],
  [0.5, 2.5],
  [2, 3],
  [4, 3],
  [6, 3],
  [8, 7],
  [10, 7],
  [12, 7],
  [13.5, 6],
  [14, 4],
];
const RUN: [number, number] = [2, 7];

/** The prepared outline. */
function prepare(outline: IAutoMovieViewPart.IOutline): IAutoMovieViewOutline.IOutline {
  const prepared: IAutoMovieViewOutline.IResult = AutoMovieEngineViewOutline.create(outline);
  assert.ok(prepared.success, "the outline is admitted");
  return prepared.value;
}

/** The outline's value at a station. */
function read(outline: IAutoMovieViewOutline.IOutline, station: number): number {
  const value = AutoMovieEngineViewOutlineRead.value(outline, station);
  assert.ok(value.success, `reads at ${station}`);
  return value.value;
}

/** The largest distance by which the outline leaves its knots' values over each span of the run. */
function ringing(outline: IAutoMovieViewOutline.IOutline): number {
  let worst: number = 0;
  for (let k: number = RUN[0]; k < RUN[1]; ++k) {
    const [a, va] = KNOTS[k]!;
    const [b, vb] = KNOTS[k + 1]!;
    for (let j: number = 1; j < 64; ++j) {
      const v: number = read(outline, a + ((b - a) * j) / 64);
      worst = Math.max(worst, Math.min(va, vb) - v, v - Math.max(va, vb));
    }
  }
  return worst;
}

describe("humanMouthOutline", (): void => {
  const outline: IAutoMovieViewPart.IOutline = humanMouthOutline("step", KNOTS, RUN);

  test("passes through every knot", (): void => {
    const prepared: IAutoMovieViewOutline.IOutline = prepare(outline);
    for (const [station, value] of KNOTS) assert.ok(Math.abs(read(prepared, station) - value) < 1e-9, `at ${station}`);
  });

  test("keeps each span of the run within its knots' values, where a natural cubic rings past the step", (): void => {
    assert.ok(ringing(prepare(outline)) < 1e-9);
    const natural: IAutoMovieViewPart.IOutline = {
      knots: outline.knots.map(({ site, station, value }: IAutoMovieViewPart.IKnot): IAutoMovieViewPart.IKnot => ({
        site,
        station,
        value,
      })),
    };
    assert.ok(ringing(prepare(natural)) > 0.1);
  });

  test("sets jets on the run alone, with zero curvature", (): void => {
    outline.knots.forEach((knot: IAutoMovieViewPart.IKnot, i: number): void => {
      if (i < RUN[0] || i > RUN[1]) assert.equal(knot.jet, undefined, `knot ${i} keeps the natural cubic`);
      else assert.equal(knot.jet?.second, 0, `knot ${i}`);
    });
  });
});
