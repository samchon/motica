import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkSectionCrossing } from "./humanTrunkSectionCrossing";

/** Identify each measured phase independently of the root estimate. */
function finding(phase: number, severity: "warning" | "error"): IAutoMovieGeometryError {
  return {
    domain: "geometry",
    kind: "surface",
    severity,
    path: "section.phase",
    value: phase,
    expected: "An admitted phase",
    reason: "The phase meets the section boundary.",
    fix: "Inspect the boundary control.",
  };
}

test("keeps both endpoint warnings and reuses the first endpoint when it is the root", (): void => {
  const reads: number[] = [];
  function read(phase: number): IAutoMovieResult<AutoMovieVector2Tuple, IAutoMovieGeometryError, null> {
    reads.push(phase);
    return { success: true, value: [2, phase], warnings: [finding(phase, "warning")] };
  }
  const result: ReturnType<typeof humanTrunkSectionCrossing> =
    humanTrunkSectionCrossing(read, -1, -1, 1, 1e-9);
  assert.ok(result.success);
  assert.deepEqual(result.value, { phase: -1, point: [2, -1] });
  assert.deepEqual(reads, [-1, 1]);
  assert.deepEqual(result.warnings, [finding(-1, "warning"), finding(1, "warning")]);
});

test("returns the unread phase's finding with the warnings from every probe in order", (): void => {
  const error: IAutoMovieGeometryError = finding(0, "error");
  function read(phase: number): IAutoMovieResult<AutoMovieVector2Tuple, IAutoMovieGeometryError, null> {
    const warnings: IAutoMovieGeometryError[] = [finding(phase, "warning")];
    return phase === 0
      ? { success: false, value: null, errors: [error], warnings }
      : { success: true, value: [2, phase], warnings };
  }
  const result: ReturnType<typeof humanTrunkSectionCrossing> =
    humanTrunkSectionCrossing(read, 0, -1, 1, 1e-9);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0], error);
  assert.deepEqual(result.warnings, [
    finding(-1, "warning"),
    finding(1, "warning"),
    finding(0, "warning"),
  ]);
});
