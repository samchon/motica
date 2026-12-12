import assert from "node:assert/strict";
import { test } from "vitest";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";

import { prepareHumanPlaceCue } from "./prepareHumanPlaceCue";

test("reads a named cue track and refuses an unknown one with the known tracks", async () => {
  const { state } = await standingPerformanceState();
  const cues = { drum: [{ name: "beat", time: 1 }] };
  const place = prepareHumanPlaceCue({ ...state, cues }, (id: string): string => `${id} track`);
  const placed = place("drum");
  assert.ok(placed.success);
  assert.equal(placed.value, cues.drum);
  const missing = place("bell");
  assert.ok(!missing.success);
  assert.equal(missing.value, null);
  const finding = missing.errors[0]!;
  assert.equal(finding.domain, "motion");
  assert.equal(finding.kind, "participant");
  assert.equal(finding.path, "bell track");
  assert.match(finding.reason, /bell/);
  assert.deepEqual(finding.feasible, { kind: "alternatives", values: ["drum"] });
});
