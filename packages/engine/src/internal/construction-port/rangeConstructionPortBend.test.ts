import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstructionPortLoop } from "@automovie/interface";

import { bendConstructionPortLoop } from "./bendConstructionPortLoop";
import { rangeConstructionPortBend } from "./rangeConstructionPortBend";

describe("rangeConstructionPortBend", () => {
  // Centre 250 mm at phase 1, semi-axes 125 mm and 0.5 rad.
  const loop = (bend?: number[], sense: 1 | -1 = 1): IAutoMovieConstructionPortLoop => ({
    centre: { station: 0.25, phase: 1 },
    semi: { stationMetres: 0.125, phaseRadians: 0.5 },
    sense,
    ...(bend === undefined ? {} : { bend }),
  });
  // The bend read densely at shares of the semi-axis, millimetres.
  const sampled = (l: IAutoMovieConstructionPortLoop, reach: number): [number, number] => {
    const read = bendConstructionPortLoop(l);
    const values: number[] = Array.from({ length: 20001 }, (_, i) => {
      const share: number = -reach + (2 * reach * i) / 20000;
      return read(l.centre.phase + share * l.sense * l.semi.phaseRadians)[0];
    });
    return [Math.min(...values), Math.max(...values)];
  };

  test("bounds a straight loop by zero", () => {
    assert.deepEqual(rangeConstructionPortBend(loop(), 1.5), [0, 0]);
  });

  test("finds a span's interior extremes, not only its knots", () => {
    const l: IAutoMovieConstructionPortLoop = loop([0, 0.001, -0.002, 0.0005]);
    const [low, high] = rangeConstructionPortBend(l, 1);
    const [sLow, sHigh] = sampled(l, 1);
    assert.ok(Math.abs(low - sLow) < 1e-6 && Math.abs(high - sHigh) < 1e-6, `${low} ${high} vs ${sLow} ${sHigh}`);
    assert.ok(high > 1 && low < -2, "the spline overshoots its knots");
  });

  test("runs straight past the end knots out to the reach", () => {
    const l: IAutoMovieConstructionPortLoop = loop([-0.0027, 0, -0.0027], -1);
    const [low, high] = rangeConstructionPortBend(l, 1.4);
    const [sLow, sHigh] = sampled(l, 1.4);
    assert.ok(Math.abs(low - sLow) < 1e-6 && Math.abs(high - sHigh) < 1e-6, `${low} ${high} vs ${sLow} ${sHigh}`);
    assert.ok(low < -2.7, "the straight end continues the fall");
  });
});
