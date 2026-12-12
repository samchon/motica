import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieInspectionDiagnostics, IAutoMovieInspectionLegendEntry } from "@automovie/interface";

import type { ICreateInspectionDiagnosticOverlayWitness } from "./ICreateInspectionDiagnosticOverlayWitness";
import { legendOf } from "./legendOf";
import { select } from "./select";

test("counts confirmed and possible production errors in two legend entries", () => {
  const legend: IAutoMovieInspectionLegendEntry[] = legendOf([{ color: 0xff0000 }, { color: 0xe6a300 }, { color: 0xff0000 }]);
  assert.deepEqual(legend, [
    { label: "production error", color: 0xff0000, count: 2 },
    { label: "possible production error", color: 0xe6a300, count: 1 },
  ]);
});

test("leaves out an empty entry", () => {
  assert.deepEqual(legendOf([]), []);
  assert.deepEqual(legendOf([{ color: 0xe6a300 }]), [{ label: "possible production error", color: 0xe6a300, count: 1 }]);
});

function finding(
  category: "error" | "warning",
  confidence: "candidate" | "confirmed",
  witness: IAutoMovieInspectionDiagnostics.IWitness,
): IAutoMovieInspectionDiagnostics.IFinding {
  return { check: "collision", key: "k", code: "c", paths: [], category, confidence, message: "m", witness };
}

test("selects located findings of the inspected instant, coloured by category and confidence", () => {
  const diagnostics: IAutoMovieInspectionDiagnostics = {
    scope: "film",
    time: { filmTime: 2 },
    coverage: [],
    findings: [
      finding("error", "confirmed", { point: { x: 1, y: 2, z: 3 } }),
      finding("error", "candidate", { point: { x: 4, y: 5, z: 6 }, time: { filmTime: 2 } }),
      finding("warning", "confirmed", { point: { x: 0, y: 0, z: 0 } }),
      finding("error", "confirmed", {}),
      finding("error", "confirmed", { point: { x: 0, y: 0, z: 0 }, time: { filmTime: 1 } }),
    ],
  };
  const witnesses: ICreateInspectionDiagnosticOverlayWitness[] = select(diagnostics);
  assert.deepEqual(witnesses, [
    { point: { x: 1, y: 2, z: 3 }, color: 0xff0000 },
    { point: { x: 4, y: 5, z: 6 }, color: 0xe6a300 },
    { point: { x: 0, y: 0, z: 0 }, color: 0xe6a300, warning: true },
  ]);
  assert.deepEqual(select(undefined), []);
});
