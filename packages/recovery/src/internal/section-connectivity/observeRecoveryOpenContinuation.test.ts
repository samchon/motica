import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  AutoMovieCubicBezierControls3,
  IAutoMovieRecoveryInput,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoverySectionReport,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { observeRecoveryOpenContinuation } from "./observeRecoveryOpenContinuation";

const rectangle: IAutoMovieRecoveryInput = {
  verticesMm: [[0, 0, 0], [2, 0, 0], [2, 0, 2], [0, 0, 2]],
  triangles: [[0, 1, 2], [0, 2, 3]],
  axis: [0, 0, 1],
  reference: [1, 0, 0],
  stepMm: 1,
  toleranceMm: 0.01,
  chordToleranceMm: 0.01,
  maxSections: 10,
  maxSpans: 16,
  exactCoordinateAliases: false,
  sourceOrientationSign: 1,
  cornerDegrees: 30,
};

function saved(
  input: IAutoMovieRecoveryInput,
  matchesSourceOrder: boolean,
): IAutoMovieRecoveryMeshSections {
  const { verticesMm: _vertices, triangles: _triangles, ...policy } = input;
  const stations: readonly number[] = [1 / 2, 3 / 2];
  const reports = stations.map((z): IAutoMovieRecoverySectionReport => {
    const span: AutoMovieCubicBezierControls3 = [[2, 0, z], [4 / 3, 0, z], [2 / 3, 0, z], [0, 0, z]];
    const controls: AutoMovieCubicBezierControls3 = matchesSourceOrder
      ? span
      : [span[3], span[2], span[1], span[0]];
    return {
      coordinateMm: z,
      fits: [],
      open: [{
        curve: {
          type: "cubicBezier",
          name: ["section", z, "contour", 0].join("."),
          closed: false,
          unit: "mm",
          phaseUnit: "mm",
          phaseIntervals: [2],
          spans: [controls],
        },
        sampleMaximumMm: 0,
        polylineUpperEstimateMm: 0,
        toleranceMet: true,
        observationsPerSpan: 2,
        handleFallbacks: 0,
      }],
      isolatedContactsMm: [],
      diagnostics: [],
    };
  });
  return {
    loft: {
      sections: stations.map((coordinateMm) => ({ coordinateMm, loops: [] })),
      events: [],
      chordToleranceMm: input.chordToleranceMm,
    },
    reports,
    diagnostics: [],
    topologyGaps: [],
    unconsumedEvents: [],
    policy,
    summary: { observations: 4, spans: 2, sections: 2, events: 0, aliases: 0 },
  };
}

test("pairs the two open section lines and applies the registered material-side sign", (): void => {
  const progress: [number, number][] = [];
  // Both faces point toward -Y. A +Z cutting normal gives a +X tangent,
  // opposite the saved path's decreasing X order.
  const expected = [{
    beforeSection: 0,
    afterSection: 1,
    pairs: [{ before: 0, after: 0, reverseAfter: false }],
    unresolved: [],
  }];
  const forward = requireRecoveryValue(observeRecoveryOpenContinuation(
    rectangle,
    saved(rectangle, true),
    (completed, total): void => { progress.push([completed, total]); },
  ));
  assert.deepEqual(forward.intervals, expected);
  assert.deepEqual(forward.orientations, [[-1], [-1]]);
  assert.deepEqual(progress, [[1, 2], [2, 2]]);

  const reversedMaterial: IAutoMovieRecoveryInput = { ...rectangle, sourceOrientationSign: -1 };
  const reversed = requireRecoveryValue(observeRecoveryOpenContinuation(reversedMaterial, saved(reversedMaterial, true)));
  assert.deepEqual(reversed.intervals, expected);
  assert.deepEqual(reversed.orientations, [[1], [1]]);
});

test("retains the saved ordinals as unresolved when their endpoint order changes", (): void => {
  const result = requireRecoveryValue(observeRecoveryOpenContinuation(rectangle, saved(rectangle, false)));
  assert.deepEqual(result.orientations, [[null], [null]]);
  assert.deepEqual(result.intervals, [{
    beforeSection: 0,
    afterSection: 1,
    pairs: [],
    unresolved: [
      {
        before: [],
        after: [],
        reason: "Open, isolated or unrepresented source contour in this slab component",
      },
      {
        before: [0],
        after: [0],
        reason: "Saved open coefficients have no identical endpoint-bound source observation",
      },
    ],
  }]);
});

test("refuses to reuse saved open sections after the registered policy or station addresses change", (): void => {
  const bundle = saved(rectangle, true);
  const policy = observeRecoveryOpenContinuation({ ...rectangle, sourceOrientationSign: -1 }, bundle);
  assert.equal(policy.success, false);
  assert.match(policy.errors[0]!.reason, /Saved fitting and station policy must remain unchanged/u);
  assert.equal(policy.value, null);
  const firstStation = observeRecoveryOpenContinuation(rectangle, {
    ...bundle,
    reports: [{ ...bundle.reports[0]!, coordinateMm: 1 / 4 }, bundle.reports[1]!],
  });
  assert.equal(firstStation.success, false);
  assert.match(firstStation.errors[0]!.reason, /Increasing aligned saved stations required/u);
  assert.equal(firstStation.value, null);
  const station = observeRecoveryOpenContinuation(rectangle, {
    ...bundle,
    reports: [bundle.reports[0]!, { ...bundle.reports[1]!, coordinateMm: 1 / 4 }],
  });
  assert.equal(station.success, false);
  assert.match(station.errors[0]!.reason, /Increasing aligned saved stations required/u);
  assert.deepEqual(station.value?.orientations, [[-1]]);
  assert.deepEqual(station.value?.intervals, []);
});
