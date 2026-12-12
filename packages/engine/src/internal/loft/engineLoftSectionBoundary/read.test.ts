import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionBoundary, IAutoMovieLoftViewRead, IAutoMovieViewSectionField, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { read } from "./read";
import { transform } from "./transform";

// Extent q grows as (1 + q) e^{k s} with k = 0.1 (q + 1): its log is linear,
// so the Hermite bridge of log controls reproduces it exactly. Shoulders
// stay constant, so their logit is constant.
const K: number[] = [0.1, 0.2, 0.3, 0.4];
const SHOULDERS: number[] = [0.3, 0.4, 0.5, 0.6];
const at = (s: number): IAutoMovieLoftViewRead.IJets => ({
  extents: K.map((k: number, q: number): IAutoMovieViewSectionField.IStationJet => {
    const v: number = (1 + q) * Math.exp(k * s);
    return [v, k * v, k * k * v];
  }),
  shoulders: SHOULDERS.map((v: number): IAutoMovieViewSectionField.IStationJet => [v, 0, 0]),
});
const bridge = (s0: number, s1: number): IAutoMovieLoftSectionBoundary.IBridge => ({
  kind: "native",
  ends: [
    { station: s0, inputs: at(s0) },
    { station: s1, inputs: at(s1) },
  ],
  controls: [transform(at(s0)), transform(at(s1))],
});

describe("read", () => {
  test("reproduces log-linear extents and constant shoulders inside the span", () => {
    for (const s of [2.5, 5, 7.25]) {
      const out: IAutoMovieResult<
        IAutoMovieLoftViewRead.IJets,
        IAutoMovieGeometryError,
        null
      > = read(bridge(0, 10), s);
      assert.ok(out.success);
      if (!out.success) continue;
      const expected: IAutoMovieLoftViewRead.IJets = at(s);
      [...out.value.extents, ...out.value.shoulders].forEach(
        (jet: IAutoMovieViewSectionField.IStationJet, q: number): void => {
          const want: IAutoMovieViewSectionField.IStationJet =
            q < 4 ? expected.extents[q]! : expected.shoulders[q - 4]!;
          jet.forEach((v: number, k: number): void =>
            assert.ok(Math.abs(v - want[k]!) <= 1e-12 * Math.max(1, Math.abs(want[k]!)), `${s} ${q} ${k}`),
          );
        },
      );
    }
  });

  test("returns copies of the exact endpoint jets", () => {
    const b: IAutoMovieLoftSectionBoundary.IBridge = bridge(0, 10);
    for (const [s, end] of [[0, b.ends[0]], [10, b.ends[1]]] as const) {
      const out = read(b, s);
      assert.ok(out.success);
      if (!out.success) continue;
      assert.deepEqual(out.value, end.inputs);
      assert.notEqual(out.value.extents[0], end.inputs.extents[0]);
    }
  });

  test("refuses a span too narrow for its second derivative", () => {
    // 1 / (1e-160)^2 = 1e320 overflows binary64.
    const out = read(bridge(0, 1e-160), 5e-161);
    assert.equal(out.success, false);
    if (!out.success) assert.match(readGeometryFailureReason(out), /not representable over this span/);
  });

  test("passes on an admission refusal", () => {
    const out = read(bridge(0, 10), 11);
    assert.equal(out.success, false);
    if (!out.success) assert.match(readGeometryFailureReason(out), /outside station/);
  });
});
