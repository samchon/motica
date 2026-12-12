import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieCubicBezierCurve64,
  IAutoMovieRecoveryOrderedCuts,
  IAutoMovieRecoveryOrderedLineage,
  IAutoMovieRecoverySavedCurveBinding,
  IAutoMovieRecoverySectionsInput,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import { observeRecoverySections } from "../mesh-observations/observeRecoverySections";
import { bindRecoverySavedFits } from "./bindRecoverySavedFits";
import { observeRecoveryOrderedCuts } from "./observeRecoveryOrderedCuts";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("bindRecoverySavedFits", (): void => {
  /** A closed right tetrahedron cut at z = 1 mm: one closed triangle with three corners. */
  const sections: IAutoMovieRecoverySectionsInput = {
    name: "tet",
    coordinatesMm: [1],
    verticesMm: [[0, 0, 0], [3, 0, 0], [0, 3, 0], [0, 0, 3]],
    triangles: [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]],
    axis: [0, 0, 1],
    reference: [0, 1, 0],
    toleranceMm: 0.01,
    maxSpans: 32,
    exactCoordinateAliases: false,
    sourceOrientationSign: 1,
    cornerDegrees: 45,
    includeExactSourceLineage: true,
  };
  const lineage: IAutoMovieRecoverySourceLineage[] = [];
  const observed = observeRecoverySections(sections, {
    curveFormat: "bezier",
    onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
      lineage.push(record);
    },
  });
  assert.ok(observed.success && observed.value !== null);
  const saved: IAutoMovieCubicBezierCurve64 | undefined = observed.value.sections[0]?.loops[0]?.curve;
  assert.ok(saved !== undefined);
  const curve: IAutoMovieCubicBezierCurve64 = saved;
  const input: IAutoMovieRecoveryOrderedLineage.IInput = {
    name: "tet",
    sourceIdentity: "source",
    sourceSelectionIdentity: "selection",
    verticesMm: sections.verticesMm,
    triangles: sections.triangles,
    axis: sections.axis,
    reference: sections.reference,
    exactCoordinateAliases: false,
    originalTriangleIds: [0, 1, 2, 3],
    savedSections: [
      {
        coordinateMm: 1,
        sourceIdentity: "source",
        sourceSelectionIdentity: "selection",
        observationIdentity: "observation",
        frame: observed.value.frame,
        exactCoordinateAliases: false,
        sourceLineage: lineage,
      },
    ],
  };
  const cuts: IAutoMovieRecoveryOrderedCuts = requireRecoveryValue(observeRecoveryOrderedCuts(input));
  const target: IAutoMovieRecoveryOrderedLineage.ITarget = {
    coordinateMm: 1,
    contourIndex: 0,
    observationIdentity: "observation",
    curve,
    policy: { toleranceMm: 0.01, maxSpans: 32, cornerDegrees: 45, sourceOrientationSign: 1 },
  };
  function bezier(span: readonly Readonly<AutoMovieVector3Tuple>[], t: number): AutoMovieVector3Tuple {
    const w: number[] = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3];
    const at = (k: number): number => span.reduce((sum: number, p: Readonly<AutoMovieVector3Tuple>, i: number): number => sum + w[i] * p[k], 0);
    return [at(0), at(1), at(2)];
  }

  test("binds a curve replayed from its own raw contour pointwise", (): void => {
    const [bound] = requireRecoveryValue(bindRecoverySavedFits(input, cuts, [target]));
    assert.ok(bound !== undefined);
    assert.deepEqual(
      [bound.status, bound.completedStages, bound.historicalAcceptedTraceVerified],
      ["bound-exact-saved-cubic", ["replay-fit", "saved-geometry-equality", "accepted-sample-map", "saved-endpoint-jets"], false],
    );
    const raw = cuts.sections[0].contours[0].points;
    const samples: NonNullable<IAutoMovieRecoverySavedCurveBinding["samples"]> = bound.samples ?? [];
    // Every raw point is sampled, and each sample lies on its saved span within the fit tolerance.
    assert.deepEqual([...new Set(samples.map((sample) => sample.rawPointIndex))].sort(), raw.map((_, i: number): number => i));
    for (const sample of samples) {
      const point: AutoMovieVector3Tuple = bezier(curve.spans[sample.spanIndex], sample.localParameter);
      const p = raw[sample.rawPointIndex].p;
      assert.ok(Math.hypot(point[0] - p[0], point[1] - p[1], point[2] - p[2]) <= 0.01, `sample ${sample.rawPointIndex}`);
    }
    assert.deepEqual(
      (bound.endpointJets ?? []).map((jet) => jet.widthMm),
      curve.phaseIntervals,
    );
  });

  test("leaves repeated, unpublished, misconfigured and altered targets unavailable", (): void => {
    const duplicate: ReturnType<typeof bindRecoverySavedFits> = bindRecoverySavedFits(input, cuts, [target, target]);
    assert.equal(duplicate.success, false);
    assert(duplicate.value !== null);
    const [first, repeated] = duplicate.value;
    assert.deepEqual([first?.status, repeated?.status, repeated?.diagnostic], ["bound-exact-saved-cubic", "unavailable", "Repeated saved-fit target"]);
    const reasons = (candidate: IAutoMovieRecoveryOrderedLineage.ITarget): string | undefined => {
      const refused: ReturnType<typeof bindRecoverySavedFits> = bindRecoverySavedFits(input, cuts, [candidate]);
      assert.equal(refused.success, false);
      assert.equal(refused.value, null);
      return refused.errors[0]?.reason;
    };
    assert.equal(reasons({ ...target, contourIndex: 5 }), "Saved-fit target has no qualified nondegenerate raw contour");
    assert.equal(reasons({ ...target, curve: { ...curve, name: "other" } }), "Saved coefficient target is not its committed raw publication");
    assert.equal(reasons({ ...target, policy: { ...target.policy, toleranceMm: 0 } }), "Saved-fit policy is invalid");
    const shifted: IAutoMovieCubicBezierCurve64 = {
      ...curve,
      spans: curve.spans.map((span, i: number) => (i === 0 ? [[span[0][0] + 1e-3, span[0][1], span[0][2]], span[1], span[2], span[3]] : span)),
    };
    const replayed: ReturnType<typeof bindRecoverySavedFits> = bindRecoverySavedFits(input, cuts, [{ ...target, curve: shifted }]);
    assert.equal(replayed.success, false);
    assert(replayed.value !== null);
    const [altered] = replayed.value;
    assert.deepEqual([altered?.status, altered?.completedStages, altered?.historicalAcceptedTraceVerified], ["unavailable", ["replay-fit"], false]);
    assert.match(altered?.diagnostic ?? "", /differ from the saved curve/u);
  });

  test("refuses cuts of another source selection", (): void => {
    const refused: ReturnType<typeof bindRecoverySavedFits> = bindRecoverySavedFits(input, { ...cuts, sourceIdentity: "other" }, [target]);
    assert.equal(refused.success, false);
    assert.match(refused.errors[0]!.reason, /another source selection/u);
    assert.equal(refused.value, null);
  });
});
