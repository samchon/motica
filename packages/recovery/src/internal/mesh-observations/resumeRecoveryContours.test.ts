import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryContourResume,
  IAutoMovieRecoveryContourResumeInput,
  IAutoMovieRecoveryContourResumePolicy,
  IAutoMovieRecoverySavedSection,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryPlaneFrame } from "../mesh-measurement/createRecoveryPlaneFrame";
import { resumeRecoveryContours } from "./resumeRecoveryContours";

describe("resumeRecoveryContours", (): void => {
  /** A closed right tetrahedron; the plane z = 1 cuts one closed triangle through faces 1, 2 and 3. */
  const plane: IAutoMoviePlaneFrame = requireRecoveryValue(createRecoveryPlaneFrame([0, 0, 0], [0, 0, 1], [0, 1, 0]));
  const failed: IAutoMovieRecoverySourceLineage = {
    coordinateMm: 1,
    contourIndex: 0,
    sourceTriangleIds: [1, 2, 3],
    exactSourceTriangleIds: [1, 2, 3],
    publication: { success: false, type: "failed", diagnostic: "fit refused" },
  };
  const saved: IAutoMovieRecoverySavedSection = {
    coordinateMm: 1,
    sourceIdentity: "source",
    sourceSelectionIdentity: "selection",
    observationIdentity: "observation",
    frame: { originMm: plane.origin, n: plane.n, u: plane.u, v: plane.v },
    exactCoordinateAliases: false,
    sourceLineage: [failed],
  };
  const policy: IAutoMovieRecoveryContourResumePolicy = {
    observationIdentity: "observation",
    toleranceMm: 0.01,
    cornerDegrees: 45,
    sourceOrientationSign: 1,
    originalMaxSpans: 1,
  };
  const input: IAutoMovieRecoveryContourResumeInput = {
    name: "tet",
    verticesMm: [[0, 0, 0], [3, 0, 0], [0, 3, 0], [0, 0, 3]],
    triangles: [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]],
    axis: [0, 0, 1],
    reference: [0, 1, 0],
    exactCoordinateAliases: false,
    sourceIdentity: "source",
    sourceSelectionIdentity: "selection",
    savedSections: [saved],
    fitPolicies: [policy],
    targets: [{ coordinateMm: 1, contourIndex: 0 }],
  };

  test("refits a failed raw contour with one span per actual raw edge", (): void => {
    const phases: string[] = [];
    const result = resumeRecoveryContours(input, {
      curveFormat: "bezier",
      onProgress: (phase: string, done: number, total: number): void => {
        phases.push(`${phase} ${done}/${total}`);
      },
    });
    assert.ok(result.success && result.value !== null);
    assert.deepEqual([result.operator, result.type], ["contour-resume-v1", "complete"]);
    assert.deepEqual(phases, ["contour-resume-cuts 0/1", "contour-resume-cuts 1/1", "contour-resume-fit 0/1", "contour-resume-fit 1/1"]);
    const [target] = result.value.targets;
    assert.ok(target !== undefined);
    // Three faces emit at most nine cut edges; the closed triangle has three.
    assert.deepEqual(
      [target.closed, target.actualObservationCount, target.actualRawEdgeCount, target.exactSourceFaceCount, target.plannedSpanUpperBound, target.maxSpans],
      [true, 3, 3, 3, 9, 3],
    );
    assert.deepEqual([target.previousFailureDiagnostic, target.originalPolicy], ["fit refused", policy]);
    assert.ok(target.outcome.success);
    assert.equal(target.outcome.patchCurveIndex, 0);
    assert.equal(result.value.fits.length, 1);
    assert.deepEqual([result.value.preservedOriginals, result.value.originalCurveCoefficientsRead], [[], false]);
  });

  test("preserves an untargeted original publication", (): void => {
    const result = resumeRecoveryContours({ ...input, fitPolicies: [], targets: [] }, { curveFormat: "bezier" });
    assert.ok(result.success && result.value !== null);
    assert.deepEqual(result.value.preservedOriginals, [
      { coordinateMm: 1, originalRawContourIndex: 0, observationIdentity: "observation", publication: failed.publication },
    ]);
    assert.deepEqual([result.value.targets, result.value.fits], [[], []]);
  });

  test("retains the verified cut and completed fit on cancellation", (): void => {
    const completed: ReturnType<typeof resumeRecoveryContours<"bezier">> = resumeRecoveryContours(input, {
      curveFormat: "bezier",
    });
    assert.ok(completed.success);
    for (const stopAt of ["contour-resume-cuts", "contour-resume-fit"]) {
      const controller: AbortController = new AbortController();
      const result: ReturnType<typeof resumeRecoveryContours<"bezier">> = resumeRecoveryContours(input, {
        curveFormat: "bezier",
        cancelled: (): boolean => controller.signal.aborted,
        onProgress: (phase: string, completed: number): void => {
          if (phase === stopAt && completed === 1) controller.abort();
        },
      });
      assert.equal(result.success, false);
      assert.equal(result.type, "cancelled");
      assert.equal(result.errors[0]?.path, stopAt);
      assert.deepEqual(result.value?.sections.map(({ coordinateMm }) => coordinateMm), [1]);
      const fitted: boolean = stopAt === "contour-resume-fit";
      assert.equal(result.value?.fits.length, fitted ? 1 : 0);
      assert.equal(result.value?.targets.length, fitted ? 1 : 0);
      if (fitted) {
        assert.deepEqual(result.warnings, completed.warnings);
        const outcome: IAutoMovieRecoveryContourResume["targets"][number]["outcome"] | undefined = result.value?.targets[0]?.outcome;
        assert.ok(outcome?.success);
        assert.equal(outcome.patchCurveIndex, 0);
      }
    }
  });

  test("refuses unfailed targets, unbound or unused policies and cancels before work", (): void => {
    const diagnostics = (request: IAutoMovieRecoveryContourResumeInput): string[] =>
      recoveryReasons(resumeRecoveryContours(request, { curveFormat: "bezier" }));
    const published: IAutoMovieRecoverySavedSection = {
      ...saved,
      sourceLineage: [{ ...failed, publication: { success: true, type: "closed", loopIndex: 0, curveName: "tet" } }],
    };
    assert.deepEqual(diagnostics({ ...input, savedSections: [published] }), ["Target 1/0 is not an original failed raw contour"]);
    assert.deepEqual(
      diagnostics({ ...input, fitPolicies: [{ ...policy, observationIdentity: "other" }] }),
      ["Target artifact observation has no caller-bound actual original policy"],
    );
    assert.deepEqual(diagnostics({ ...input, targets: [] }), ["Unused original artifact policies are not admitted"]);
    const cancelled = resumeRecoveryContours(input, { curveFormat: "bezier", cancelled: (): boolean => true });
    assert.equal(cancelled.success, false);
    assert.equal(cancelled.value, null);
    assert.deepEqual([cancelled.type, recoveryReasons(cancelled)], ["cancelled", ["Recovery cancelled at contour-resume-admission"]]);
    assert.equal(cancelled.errors[0]?.path, "contour-resume-admission");
  });
});
