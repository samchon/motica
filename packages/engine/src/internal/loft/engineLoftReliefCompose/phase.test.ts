import assert from "node:assert/strict";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieLoftRelief } from "@automovie/interface";

import { phase } from "./phase";

const bump: IAutoMovieLoftRelief = {
  name: "bump",
  stations: { start: 10, end: 30 },
  phases: { start: 0, end: 1 },
  axis: [1, 0, 0],
  rows: 7,
  columns: 7,
  heights: Array.from({ length: 49 }, (_: unknown, index: number): number =>
    index === 24 ? 9 : 0,
  ),
};

function close(actual: readonly number[], expected: readonly number[]): void {
  actual.forEach((value: number, index: number): void =>
    assert.ok(Math.abs(value - expected[index]!) <= 1e-12, `${index}: ${value}`),
  );
}

describe("phase", () => {
  test("adds the height to the point and keeps the tangent at a flat peak", () => {
    const value: { p: AutoMovieVector3Tuple; t: AutoMovieVector3Tuple } = { p: [0, 0, 0], t: [0, 1, 0] };
    assert.ok(phase(value, [bump], 20, 0.5).success);
    close(value.p, [4, 0, 0]);
    close(value.t, [0, 1, 0]);
  });

  test("adds the turning direction's phase rate times the height to the tangent", () => {
    // At the window centre e = a and de/dt = b.
    const value: { p: AutoMovieVector3Tuple; t: AutoMovieVector3Tuple } = { p: [0, 0, 0], t: [0, 0, 0] };
    assert.ok(phase(value, [{ ...bump, turn: [0, 0, 1] }], 20, 0.5).success);
    close(value.p, [4, 0, 0]);
    close(value.t, [0, 0, 4]);
  });

  test("adds the slope along the direction away from the peak", () => {
    // Half a knot before the centre in phase, the centre control weighs 2/3
    // along the station, B = 23/48 and B' = 5/8 along the phase, at 4 knots per radian.
    const b: number = 23 / 48;
    const value: { p: AutoMovieVector3Tuple; t: AutoMovieVector3Tuple } = { p: [0, 0, 0], t: [0, 0, 0] };
    assert.ok(phase(value, [bump], 20, 0.375).success);
    close(value.p, [9 * (2 / 3) * b, 0, 0]);
    close(value.t, [9 * (2 / 3) * (5 / 8) * 4, 0, 0]);
  });

  test("refuses a nonzero relief at a collapsed pole", () => {
    assert.match(readGeometryRefusal(phase({ p: [0, 0, 0], t: [0, 0, 0] }, [bump], 20, 0.5, true)), /deformed pole/);
  });
});
