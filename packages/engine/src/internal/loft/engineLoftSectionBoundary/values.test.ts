import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionBoundary, IAutoMovieLoftViewRead, IAutoMovieViewSectionField, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { transform } from "./transform";
import { values } from "./values";

// Log-linear extents (1 + q) e^{k s} and constant shoulders, as in read's suite.
const K: number[] = [0.1, 0.2, 0.3, 0.4];
const SHOULDERS: number[] = [0.3, 0.4, 0.5, 0.6];
const at = (s: number): IAutoMovieLoftViewRead.IJets => ({
  extents: K.map((k: number, q: number): IAutoMovieViewSectionField.IStationJet => {
    const v: number = (1 + q) * Math.exp(k * s);
    return [v, k * v, k * k * v];
  }),
  shoulders: SHOULDERS.map((v: number): IAutoMovieViewSectionField.IStationJet => [v, 0, 0]),
});
const bridge: IAutoMovieLoftSectionBoundary.IBridge = {
  kind: "native",
  ends: [
    { station: 0, inputs: at(0) },
    { station: 10, inputs: at(10) },
  ],
  controls: [transform(at(0)), transform(at(10))],
};

describe("values", () => {
  test("reproduces log-linear extents and constant shoulders inside the span", () => {
    const out: IAutoMovieResult<
      IAutoMovieLoftViewRead.IValues,
      IAutoMovieGeometryError,
      null
    > = values(bridge, 5);
    assert.ok(out.success);
    if (!out.success) return;
    K.forEach((k: number, q: number): void => {
      const want: number = (1 + q) * Math.exp(5 * k);
      assert.ok(Math.abs(out.value.extents[q]! / want - 1) < 1e-12, `${q}`);
      assert.ok(Math.abs(out.value.shoulders[q]! - SHOULDERS[q]!) < 1e-15, `${q}`);
    });
  });

  test("returns the exact endpoint values", () => {
    const out = values(bridge, 10);
    assert.deepEqual(out, {
      success: true,
      value: {
        extents: at(10).extents.map((jet: IAutoMovieViewSectionField.IStationJet): number => jet[0]),
        shoulders: SHOULDERS,
      },
    });
  });

  test("passes on an admission refusal", () => {
    const out = values(bridge, -1);
    assert.equal(out.success, false);
  });
});
