import assert from "node:assert/strict";
import type { IAutoMovieActingRhythmError, IAutoMovieConstraintError, IAutoMovieInspectionDiagnostics, IAutoMovieMotionError } from "@automovie/interface";
import { test } from "vitest";

import { isBlockingInspectionFinding } from "../delivery-verification/isBlockingInspectionFinding";
import { select } from "../diagnostic-overlays/select";
import { projectMotionDiagnostics } from "./projectMotionDiagnostics";

test("shows a recoverable refusal's timed witness on the nearest frame without blocking release", (): void => {
  const point = { x: 1, y: 2, z: 3 };
  const common = {
    path: "hand",
    value: 2,
    expected: "Reach the intended grip point",
    reason: "The wrist falls short",
    fix: "Move the body within reach",
    location: { subject: "actor", filmTime: 0.123, point },
  };
  const refusal: IAutoMovieMotionError = {
    ...common, domain: "motion", kind: "reach", severity: "error",
    performer: "actor", act: "grip", instance: 1, axis: "hand", feasible: null,
  };
  const rhythm: IAutoMovieActingRhythmError = {
    ...common, domain: "rhythm", kind: "frozen-hold", severity: "warning", span: { start: 0.1, end: 0.2 },
  };
  const filmTime: number = 4 / 30;
  const read: ReturnType<typeof projectMotionDiagnostics> = projectMotionDiagnostics([refusal, rhythm], 30, 1);
  const findings: IAutoMovieInspectionDiagnostics["findings"] = read(filmTime).findings;
  assert.equal(findings.length, 2);
  assert.equal(findings[0]?.witness.time?.filmTime, 0.123);
  assert.ok(findings.every((finding): boolean => !isBlockingInspectionFinding(finding)));
  assert.deepEqual(select({ scope: "film", time: { filmTime }, coverage: [], findings }), [
    { point, color: 0xff0000, fill: true }, { point, color: 0xe6a300, warning: true },
  ]);
  const next: IAutoMovieInspectionDiagnostics["findings"] = read(5 / 30).findings;
  assert.equal(next.length, 1);
  assert.equal(next[0]?.check, "acting-rhythm");
  assert.equal(next[0]?.witness.point, undefined);
  const preview: IAutoMovieInspectionDiagnostics["findings"] = read(0.1, { start: 0.05, end: 0.15 }).findings;
  assert.deepEqual(select({ scope: "film", time: { filmTime: 0.1 }, coverage: [], findings: preview }), [
    { point, color: 0xff0000, fill: true }, { point, color: 0xe6a300, warning: true },
  ]);
  assert.deepEqual(read(0.119, undefined, true).findings.map(({ check, witness }) =>
    [check, witness.time?.filmTime, witness.point],
  ), [["acting-rhythm", 0.123, undefined]]);
  assert.deepEqual(read(0.123, undefined, true).findings.map(({ check, witness }) =>
    [check, witness.time?.filmTime, witness.point],
  ), [["motion-refusal", 0.123, point], ["acting-rhythm", 0.123, point]]);
  const nativeGrip: IAutoMovieInspectionDiagnostics.IFinding = {
    check: "grip", key: "left-hand", code: "grip-range-error", paths: ["actor/hand"],
    category: "error", confidence: "confirmed", message: "The held object's orientation exceeds the grip range.",
    witness: { point, measurements: [{ name: "angle", value: 2.43, limit: 0.5, unit: "rad" }] },
  };
  assert.deepEqual([...findings, nativeGrip].filter(isBlockingInspectionFinding), [nativeGrip]);

  const end: typeof common.location = { ...common.location, filmTime: 1 };
  const endpoint: ReturnType<typeof projectMotionDiagnostics> = projectMotionDiagnostics([
    { ...refusal, location: end },
    { ...rhythm, location: end, span: { start: 1, end: 1 } },
    { ...refusal, location: { ...end, filmTime: 1.01 } },
  ], 30, 1);
  assert.deepEqual(endpoint(28 / 30).findings, []);
  assert.deepEqual(endpoint(29 / 30).findings.map(({ witness }) => [witness.time?.filmTime, witness.point]), [
    [1, point], [1, point],
  ]);
});

test("keeps the source constraint's reason and witness on the refused frame", (): void => {
  const constraint: IAutoMovieConstraintError = {
    domain: "constraint",
    kind: "physics",
    severity: "error",
    path: "$input.schedule.advance",
    value: null,
    expected: "Advance the prepared state to the next sample.",
    reason: "The contact solve exceeded its work budget",
    fix: "Increase the solver work budget.",
    location: { subject: "actor", filmTime: 0.5, point: { x: 1, y: 0, z: -1 } },
  };
  const read: ReturnType<typeof projectMotionDiagnostics> = projectMotionDiagnostics([constraint], 24, 1);
  assert.deepEqual(read(11 / 24).findings, []);
  const projected: IAutoMovieInspectionDiagnostics.IFinding | undefined = read(0.5).findings[0];
  assert.equal(projected?.check, "motion-refusal");
  assert.equal(projected?.code, "physics");
  assert.deepEqual(projected?.paths, ["actor"]);
  assert.equal(projected?.message, "The contact solve exceeded its work budget. Increase the solver work budget.");
  assert.deepEqual(projected?.witness, { time: { filmTime: 0.5 }, point: { x: 1, y: 0, z: -1 } });
});
