import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryChartAssembly,
  IAutoMovieRecoveryChartBoundary,
} from "@automovie/interface";

import { createRecoveryChartBoundary } from "../chart-boundaries/createRecoveryChartBoundary";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { assembleRecoveryChart } from "./assembleRecoveryChart";

const POLICY: IAutoMovieRecoveryChartBoundary.IPolicy = {
  toleranceMm: 1e-4,
  maxSpans: 32,
  cornerDegrees: 45,
};

/** Build a planar bicubic control grid on [x0, x1] x [y0, y1] with nu x nv spans. */
function planarChart(
  name: string,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  nu: number,
  nv: number,
  boundaries: readonly IAutoMovieRecoveryChartBoundary.IFittedBoundary[],
): IAutoMovieRecoveryChartAssembly.IChartsItem {
  const cols: number = 3 * nu + 1;
  const rows: number = 3 * nv + 1;
  const controlsMm: AutoMovieVector3Tuple[] = [];
  for (let j: number = 0; j < rows; ++j)
    for (let i: number = 0; i < cols; ++i)
      controlsMm.push([
        x0 + ((x1 - x0) * i) / (3 * nu),
        y0 + ((y1 - y0) * j) / (3 * nv),
        0,
      ]);
  const patches: IAutoMovieRecoveryChartAssembly.IChartsItemPatch[] = [];
  for (let pv: number = 0; pv < nv; ++pv)
    for (let pu: number = 0; pu < nu; ++pu) {
      const controlIds: number[] = [];
      for (let dj: number = 0; dj < 4; ++dj)
        for (let di: number = 0; di < 4; ++di)
          controlIds.push((3 * pv + dj) * cols + (3 * pu + di));
      patches.push({ id: `${name}.${pu}.${pv}`, controlIds });
    }
  const uniform = (n: number): number[] =>
    Array.from({ length: n + 1 }, (_, k: number): number => k / n);
  return {
    name,
    controlsMm,
    patches,
    partition: { u: uniform(nu), v: uniform(nv) },
    boundaries,
  };
}

describe("assembleRecoveryChart", (): void => {
  test("returns an empty canonical registry for no charts", (): void => {
    assert.deepEqual(requireRecoveryValue(assembleRecoveryChart([])), {
      controlsMm: [],
      patches: [],
      diagnostics: [],
      maximumCanonicalRestrictionDifferenceMm: 0,
      sharedBoundarySpans: 0,
      unmatchedBoundarySpans: 0,
    });
  });

  test("shares reversed canonical seam controls and corners across adjacent tensor charts", (): void => {
    const owner = createRecoveryChartBoundary(POLICY);
    // Corner ids chosen so seam ["z1", "a2"] is reversed relative to canonical ["a2", "z1"].
    const c0: AutoMovieVector3Tuple = [0, 0, 0];
    const z1: AutoMovieVector3Tuple = [30, 0, 0];
    const a2: AutoMovieVector3Tuple = [30, 30, 0];
    const c3: AutoMovieVector3Tuple = [0, 30, 0];
    const c4: AutoMovieVector3Tuple = [60, 0, 0];
    const c5: AutoMovieVector3Tuple = [60, 30, 0];

    const seam = requireRecoveryValue(owner.get(["z1", "a2"], [z1, a2]));
    assert.equal(seam.reversed, true);
    const left = planarChart("left", 0, 30, 0, 30, 1, 1, [
      requireRecoveryValue(owner.get(["c0", "z1"], [c0, z1])),
      seam,
      requireRecoveryValue(owner.get(["c3", "a2"], [c3, a2])),
      requireRecoveryValue(owner.get(["c0", "c3"], [c0, c3])),
    ]);
    const right = planarChart("right", 30, 60, 0, 30, 1, 1, [
      requireRecoveryValue(owner.get(["z1", "c4"], [z1, c4])),
      requireRecoveryValue(owner.get(["c4", "c5"], [c4, c5])),
      requireRecoveryValue(owner.get(["a2", "c5"], [a2, c5])),
      requireRecoveryValue(owner.get(["z1", "a2"], [z1, a2])),
    ]);

    const assembled: IAutoMovieRecoveryChartAssembly.IResult = requireRecoveryValue(assembleRecoveryChart([left, right]));
    // 16 + 16 controls minus 4 shared seam controls = 28 unique controls.
    assert.equal(assembled.controlsMm.length, 28);
    assert.equal(assembled.patches.length, 2);
    assert.equal(assembled.sharedBoundarySpans, 1);
    assert.equal(assembled.unmatchedBoundarySpans, 0);
    assert.ok(assembled.maximumCanonicalRestrictionDifferenceMm <= 1e-12);
    assert.deepEqual(assembled.diagnostics, []);

    const leftIds = assembled.patches[0]!.controlIds;
    const rightIds = assembled.patches[1]!.controlIds;
    // Left east edge (i = 3: indices 3, 7, 11, 15) must share exact control ids with right west edge (i = 0: 0, 4, 8, 12).
    assert.deepEqual(
      [leftIds[3], leftIds[7], leftIds[11], leftIds[15]],
      [rightIds[0], rightIds[4], rightIds[8], rightIds[12]],
    );
    assert.deepEqual(assembled.controlsMm[leftIds[3]!], z1);
    assert.deepEqual(assembled.controlsMm[leftIds[15]!], a2);
  });

  test("refuses incomplete boundary authorities and conflicting canonical controls", (): void => {
    const owner = createRecoveryChartBoundary(POLICY);
    const b0 = requireRecoveryValue(owner.get(["a", "b"], [[0, 0, 0], [30, 0, 0]]));
    const b1 = requireRecoveryValue(owner.get(["b", "c"], [[30, 0, 0], [30, 30, 0]]));
    const b2 = requireRecoveryValue(owner.get(["d", "c"], [[0, 30, 0], [30, 30, 0]]));
    const b3 = requireRecoveryValue(owner.get(["a", "d"], [[0, 0, 0], [0, 30, 0]]));
    const base = planarChart("sq", 0, 30, 0, 30, 1, 1, [b0, b1, b2, b3]);
    const incomplete: ReturnType<typeof assembleRecoveryChart> = assembleRecoveryChart([{ ...base, boundaries: [b0, b1, b2] }]);
    assert.ok(!incomplete.success);
    assert.equal(incomplete.value, null);
    assert.equal(incomplete.errors[0]?.path, "$input.charts[0]");
    assert.match(incomplete.errors[0]?.reason ?? "", /four complete boundary authorities/u);
    const shiftedSpans: typeof b1.canonicalCurve.spans = [
      [
        [30, 0, 5],
        [30, 10, 0],
        [30, 20, 0],
        [30, 30, 0],
      ],
    ];
    const shifted = {
      ...b1,
      canonicalCurve: {
        ...b1.canonicalCurve,
        spans: shiftedSpans,
      },
    };
    const conflict: ReturnType<typeof assembleRecoveryChart> = assembleRecoveryChart([{ ...base, boundaries: [b0, shifted, b2, b3] }]);
    assert.ok(!conflict.success);
    assert.equal(conflict.value, null);
    assert.equal(conflict.errors[0]?.path, "$input.charts[0].boundaries[1]");
    assert.match(conflict.errors[0]?.reason ?? "", /conflicting values/u);
  });

  test("indexes per-side knots once so multi-span assembly scales sub-quadratically (#4834)", (): void => {
    function measureKnotReads(spans: number): number {
      const uniform = (n: number): number[] =>
        Array.from({ length: n + 1 }, (_, k: number): number => k / n);
      const knotList: number[] = uniform(spans);
      const intervals: number[] = Array.from(
        { length: spans },
        (): number => 1 / spans,
      );
      let reads: number = 0;
      const countArray = (values: readonly number[]): number[] =>
        new Proxy([...values], {
          get(target, prop, receiver): unknown {
            if (typeof prop === "string" && /^\d+$/.test(prop)) ++reads;
            return Reflect.get(target, prop, receiver);
          },
        });
      const makeSide = (
        id: string,
        corners: [string, string],
        x0: number,
        y0: number,
        x1: number,
        y1: number,
      ): IAutoMovieRecoveryChartBoundary.IFittedBoundary => {
        const spanControls: [
          AutoMovieVector3Tuple,
          AutoMovieVector3Tuple,
          AutoMovieVector3Tuple,
          AutoMovieVector3Tuple,
        ][] = [];
        for (let s: number = 0; s < spans; ++s) {
          const t0: number = s / spans;
          const t1: number = (s + 1) / spans;
          const lerp = (t: number): AutoMovieVector3Tuple => [
            x0 + (x1 - x0) * t,
            y0 + (y1 - y0) * t,
            0,
          ];
          spanControls.push([
            lerp(t0),
            lerp(t0 + (t1 - t0) / 3),
            lerp(t0 + (2 * (t1 - t0)) / 3),
            lerp(t1),
          ]);
        }
        const curve = {
          type: "cubicBezier" as const,
          name: id,
          closed: false,
          unit: "mm" as const,
          phaseUnit: "normalized" as const,
          phaseIntervals: intervals,
          spans: spanControls,
        };
        return {
          id,
          reversed: false,
          corners,
          fit: {
            curve,
            sampleMaximumMm: 0,
            polylineUpperEstimateMm: 0,
            toleranceMet: true,
            observationsPerSpan: 1,
            handleFallbacks: 0,
          },
          parameters: knotList,
          knots: countArray(knotList),
          canonicalCurve: curve,
          canonicalKnots: countArray(knotList),
        };
      };
      const boundaries: IAutoMovieRecoveryChartBoundary.IFittedBoundary[] = [
        makeSide("b.0", ["c0", "c1"], 0, 0, 30, 0),
        makeSide("b.1", ["c1", "c2"], 30, 0, 30, 30),
        makeSide("b.2", ["c3", "c2"], 0, 30, 30, 30),
        makeSide("b.3", ["c0", "c3"], 0, 0, 0, 30),
      ];
      const chart = planarChart("grid", 0, 30, 0, 30, spans, spans, boundaries);
      const result: IAutoMovieRecoveryChartAssembly.IResult = requireRecoveryValue(assembleRecoveryChart([chart]));
      assert.equal(result.patches.length, spans * spans);
      return reads;
    }
    const small: number = measureKnotReads(4);
    const large: number = measureKnotReads(16);
    // For 4x spans, per-side Map indexing + binary search stays well under 6x (O(K^2) would be ~16x).
    assert.ok(large <= 6 * small, `knot reads grew from ${small} to ${large} for 4x spans`);
  });
});
