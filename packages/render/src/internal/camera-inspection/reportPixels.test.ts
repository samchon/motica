import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

import { reportPixels } from "./reportPixels";

test("reports a subject occluded past its limit with its counts and ratio", () => {
  const findings: IAutoMovieInspectionDiagnostics.IFinding[] = [];
  reportPixels(findings, "hero", { pixels: { isolated: 100, visible: 20 }, passes: 2 }, 0.5, "possible");
  assert.deepEqual(findings, [
    {
      check: "camera-occlusion",
      key: "hero",
      code: "camera-subject-occluded",
      paths: ["hero"],
      category: "error",
      confidence: "confirmed",
      message: "Required subject hero exceeds its maximum delivery pixel occlusion.",
      witness: {
        rank: 0.8,
        measurements: [
          { name: "isolated-target-pixels", value: 100, unit: "pixels" },
          { name: "visible-target-pixels", value: 20, unit: "pixels" },
          { name: "camera-audit-passes", value: 2, unit: "passes" },
          { name: "occlusion-ratio", value: 0.8, limit: 0.5, unit: "fraction" },
        ],
      },
    },
  ]);
});

test("reports a subject that covers no pixel", () => {
  const findings: IAutoMovieInspectionDiagnostics.IFinding[] = [];
  reportPixels(findings, "hero", { pixels: { isolated: 0, visible: 0 }, passes: 1 }, 0.5, "possible");
  assert.equal(findings.length, 1);
  assert.equal(findings[0]!.code, "camera-subject-no-pixels");
  assert.equal(findings[0]!.message, "Required subject hero covers no pixels in the isolated delivery image.");
  assert.equal(findings[0]!.witness.rank, 0);
  assert.equal(findings[0]!.witness.measurements?.length, 3);
});

test("reports nothing within the limit or for a subject framed out", () => {
  const findings: IAutoMovieInspectionDiagnostics.IFinding[] = [];
  reportPixels(findings, "hero", { pixels: { isolated: 100, visible: 60 }, passes: 1 }, 0.5, "possible");
  reportPixels(findings, "hero", { pixels: { isolated: 100, visible: 0 }, passes: 1 }, 0.5, "outside");
  assert.deepEqual(findings, []);
});
