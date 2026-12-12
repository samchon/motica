import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMoviePlaneFrame,
  IAutoMovieRecoverySavedSection,
  IAutoMovieRecoverySlabsInput,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryPlaneFrame } from "../mesh-measurement/createRecoveryPlaneFrame";
import { observeRecoverySlabs } from "./observeRecoverySlabs";

describe("observeRecoverySlabs", (): void => {
  /** A closed right tetrahedron; the plane z = 1 cuts one closed triangle through faces 1, 2 and 3. */
  const plane: IAutoMoviePlaneFrame = requireRecoveryValue(createRecoveryPlaneFrame([0, 0, 0], [0, 0, 1], [0, 1, 0]));
  const closed: IAutoMovieRecoverySourceLineage = {
    coordinateMm: 1,
    contourIndex: 0,
    sourceTriangleIds: [1, 2, 3],
    exactSourceTriangleIds: [1, 2, 3],
    publication: { success: true, type: "closed", loopIndex: 0, curveName: "tet" },
  };
  const saved: IAutoMovieRecoverySavedSection = {
    coordinateMm: 1,
    sourceIdentity: "source",
    sourceSelectionIdentity: "selection",
    observationIdentity: "observation",
    frame: { originMm: plane.origin, n: plane.n, u: plane.u, v: plane.v },
    exactCoordinateAliases: false,
    sourceLineage: [closed],
  };
  const input: IAutoMovieRecoverySlabsInput = {
    name: "tet",
    verticesMm: [[0, 0, 0], [3, 0, 0], [0, 3, 0], [0, 0, 3]],
    triangles: [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]],
    axis: [0, 0, 1],
    reference: [0, 1, 0],
    exactCoordinateAliases: false,
    sourceIdentity: "source",
    sourceSelectionIdentity: "selection",
    savedSections: [saved],
    slabPairs: [],
  };

  test("binds every saved section to its fresh cut and reports each phase", (): void => {
    const phases: string[] = [];
    const result = observeRecoverySlabs(input, {
      onProgress: (phase: string, done: number, total: number): void => {
        phases.push(`${phase} ${done}/${total}`);
      },
    });
    assert.ok(result.success && result.value !== null);
    assert.deepEqual([result.operator, result.type], ["source-slabs-v1", "complete"]);
    assert.deepEqual(phases, ["source-slab-cuts 0/1", "source-slab-cuts 1/1", "source-slabs 0/0"]);
    assert.deepEqual(result.value.frame, saved.frame);
    assert.deepEqual(
      [result.value.bindingAuthority, result.value.callerBindingRequired, result.value.curveCoefficientsRead, result.value.slabs],
      ["raw-cut-addresses-and-closure-only", true, false, []],
    );
    assert.deepEqual(result.value.sections[0]?.rawContours, [
      { contourIndex: 0, closed: true, observationCount: 3, savedClosureCompared: true },
    ]);
  });

  test("reports a saved section without a published loop as partial", (): void => {
    const failed: IAutoMovieRecoverySavedSection = {
      ...saved,
      sourceLineage: [{ ...closed, publication: { success: false, type: "failed", diagnostic: "fit refused" } }],
    };
    const result = observeRecoverySlabs({ ...input, savedSections: [failed] });
    assert.deepEqual([result.success, result.type], [true, "partial"]);
  });

  test("refuses a foreign saved section and an unbound raw population", (): void => {
    const foreign = observeRecoverySlabs({ ...input, savedSections: [{ ...saved, sourceIdentity: "other" }] });
    assert.deepEqual(
      [foreign.type, recoveryReasons(foreign)],
      ["refused", ["Saved section 1 has a different caller source, selection, exact-alias policy or physical frame"]],
    );
    const unbound = observeRecoverySlabs({ ...input, savedSections: [{ ...saved, sourceLineage: [] }] });
    assert.deepEqual([unbound.type, recoveryReasons(unbound)], ["refused", ["Saved section 1: saved and raw contour counts differ"]]);
  });

  test("stops before work when cancelled and refuses an unresolved plane at its source", (): void => {
    const cancelled = observeRecoverySlabs(input, { cancelled: (): boolean => true });
    assert.equal(cancelled.success, false);
    assert.equal(cancelled.value, null);
    assert.deepEqual([cancelled.type, recoveryReasons(cancelled)], ["cancelled", ["Recovery cancelled at source-slab-admission"]]);
    assert.equal(cancelled.errors[0]?.path, "source-slab-admission");
    const parallel = observeRecoverySlabs({ ...input, reference: [0, 0, 2] });
    assert.ok(!parallel.success);
    assert.equal(parallel.value, null);
    assert.deepEqual([parallel.type, parallel.errors[0]?.path, recoveryReasons(parallel)], [
      "refused", "$input.reference", ["Plane reference is parallel to its normal"],
    ]);
  });

  test("retains a bound cut when cancelled before observing slabs", (): void => {
    const completed: ReturnType<typeof observeRecoverySlabs> = observeRecoverySlabs(input);
    assert.ok(completed.success);
    const controller: AbortController = new AbortController();
    const cancelled: ReturnType<typeof observeRecoverySlabs> = observeRecoverySlabs(input, {
      cancelled: (): boolean => controller.signal.aborted,
      onProgress: (phase: string, completed: number): void => {
        if (phase === "source-slab-cuts" && completed === 1) controller.abort();
      },
    });
    assert.equal(cancelled.success, false);
    assert.equal(cancelled.type, "cancelled");
    assert.equal(cancelled.errors[0]?.path, "source-slab-cuts");
    assert.deepEqual(cancelled.value?.sections.map(({ coordinateMm }) => coordinateMm), [1]);
    assert.deepEqual(cancelled.value?.slabs, []);
    assert.deepEqual(cancelled.warnings, completed.warnings);
  });
});
