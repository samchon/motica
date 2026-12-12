import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryInput, IAutoMovieRecoveryMeshSections } from "@automovie/interface";

import { extractRecoveryMeshSections } from "./extractRecoveryMeshSections";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("extractRecoveryMeshSections", (): void => {
  /** A closed right tetrahedron with outward faces, swept 3 mm along +z. */
  const input: IAutoMovieRecoveryInput = {
    verticesMm: [[0, 0, 0], [3, 0, 0], [0, 3, 0], [0, 0, 3]],
    triangles: [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]],
    axis: [0, 0, 1],
    reference: [1, 0, 0],
    stepMm: 1,
    toleranceMm: 0.01,
    chordToleranceMm: 0.01,
    maxSections: 32,
    maxSpans: 16,
    exactCoordinateAliases: false,
    sourceOrientationSign: 1,
    cornerDegrees: 45,
  };

  test("cuts mid-step stations and replaces the guards by critical brackets at both extremes", (): void => {
    const sections: IAutoMovieRecoveryMeshSections = requireRecoveryValue(extractRecoveryMeshSections(input));
    const stations: number[] = sections.loft.sections.map((section): number => section.coordinateMm);
    // The minimum (z = 0) and maximum (z = 3) are bracketed at step/100 = 0.01 mm, and those
    // brackets delete the guards at min(step/4, extent/1000) = 0.003 mm that fall inside them.
    assert.deepEqual(stations, [0 - 0.01, 0 + 0.01, 0.5, 1.5, 2.5, 3 - 0.01, 3 + 0.01]);
    assert.deepEqual(
      sections.loft.sections.map((section): number => section.loops.length),
      [0, 1, 1, 1, 1, 1, 0],
    );
    assert.equal(sections.reports.length, stations.length);
    assert.equal(sections.policy.stepMm, input.stepMm);
  });

  test("reports progress per phase, nondecreasing and ending at each phase total", (): void => {
    const progress: Map<string, [number, number][]> = new Map();
    const sections: IAutoMovieRecoveryMeshSections = requireRecoveryValue(extractRecoveryMeshSections(input, (phase: string, completed: number, total: number): undefined => {
      progress.set(phase, [...(progress.get(phase) ?? []), [completed, total]]);
    }));
    const reported = progress.get("sections") ?? [];
    assert.deepEqual(reported[0], [0, sections.loft.sections.length]);
    assert.deepEqual(reported[reported.length - 1], [sections.loft.sections.length, sections.loft.sections.length]);
    for (const rows of progress.values())
      for (let k: number = 1; k < rows.length; k++) assert.ok(rows[k - 1][0] <= rows[k][0]);
  });

  test("refuses an invalid policy, a flat sweep and exhausted station budgets", (): void => {
    const cases = [
      [extractRecoveryMeshSections({ ...input, stepMm: 0 }), /Invalid automatic section policy/u],
      [extractRecoveryMeshSections({ ...input, cornerDegrees: 180 }), /Invalid automatic section policy/u],
      [extractRecoveryMeshSections(input, undefined, 1), /at least two automatic stations/u],
      [extractRecoveryMeshSections({ ...input, axis: [1, 1, 1], reference: [1, -1, 0], verticesMm: [[0, 0, 0], [1, -1, 0], [0, 1, -1], [1, 0, -1]] }), /no representable physical extent/u],
      [extractRecoveryMeshSections({ ...input, maxSections: 2 }), /station budget exhausted/u],
      [extractRecoveryMeshSections({ ...input, triangles: [[0, 2, 4]] }), /Valid source triangle addresses/u],
    ] as const;
    for (const [refused, reason] of cases) {
      assert.equal(refused.success, false);
      assert.match(refused.errors[0]!.reason, reason);
      assert.equal(refused.value, null);
    }
  });
});
