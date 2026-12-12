import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineCaptureRecord } from "@automovie/engine";
import type { IAutoMovieInspectionDiagnostics as Diagnostics } from "@automovie/interface";


import { reduceInspectionEpisodes } from "./reduceInspectionEpisodes";
import { selectInspectionDiagnostics } from "./selectInspectionDiagnostics";

const pair = ["dancer/hand", "wall"] as const;
const obligation = { check: "collision", key: "dancer-wall", required: true, paths: pair };
const present: Diagnostics.IFinding = {
  check: obligation.check,
  key: obligation.key,
  paths: pair,
  code: "scene-penetration",
  category: "error",
  confidence: "confirmed",
  message: "The dancer's hand crosses the wall.",
  witness: { rank: 0.125 },
};

/** Selected and unselected obligations at two independently authored film samples. */
function audit(): Diagnostics.IAudit {
  return reduceInspectionEpisodes([
    {
      scope: "wide",
      time: { filmTime: 2, outputFrame: 48 },
      coverage: [
        { ...obligation, success: false, type: "excluded", reason: "allowance", basis: "static" },
        { ...obligation, key: "bound", success: false, type: "deferred", reason: "budget", basis: "swept" },
        { ...obligation, key: "missing", success: false, type: "unsupported", reason: "missing contact" },
        { ...obligation, key: "nested", paths: ["dancer.children[0]"], success: true },
        { ...obligation, key: "elsewhere", paths: ["dancer2/hand"], success: true },
      ],
      findings: [],
    },
    {
      scope: "wide",
      time: { filmTime: 3, outputFrame: 72 },
      coverage: [{ ...obligation, success: true, basis: "static" }],
      findings: [present],
    },
  ]);
}

void test("selects complete path segments and original proof without filling skipped frames", () => {
  const recorded = audit();
  const selected = selectInspectionDiagnostics({ observations: recorded, paths: ["dancer"] });
  assert.deepEqual(selected.coverage.map(({ range, status }) => [
    range.first.outputFrame, range.last.outputFrame, range.coverage.key, status,
  ]), [
    [48, 48, "dancer-wall", "excluded"],
    [48, 48, "bound", "deferred"],
    [48, 48, "missing", "unsupported"],
    [48, 48, "nested", "checked-clear"],
    [72, 72, "dancer-wall", "checked-with-findings"],
  ]);
  assert.equal(selected.totalCoverage, 6);
  assert.equal(selected.totalEpisodes, 1);
  assert.equal(selected.episodes[0]?.worst.finding, present);
  assert.equal(selected.episodes[0]?.worst.time.outputFrame, 72);
  assert.deepEqual(selected.coverage[0]?.range.coverage.paths, pair);
  assert.equal(recorded.hasBlockingFinding, true);
  assert.deepEqual(selectInspectionDiagnostics({
    observations: recorded, paths: ["dancer", "unobserved"],
  }).coverage, []);
  assert.deepEqual(selectInspectionDiagnostics({
    observations: recorded, paths: ["dancer2"],
  }).episodes, []);
  assert.deepEqual(selectInspectionDiagnostics({
    observations: recorded, paths: ["dancer"], scope: "wide", check: "collision", key: "bound",
  }).coverage.map(({ status }) => status), ["deferred"]);
});

void test("selects the same evidence after journal reload and keeps unlocated facts separate", () => {
  const diagnostics = audit();
  const journal = {
    state: "complete",
    subject: { name: "placed" },
    rows: [{
      view: "film",
      pass: "beauty",
      time: { seconds: 2, frame: 48 },
      success: true,
      file: "frame.png",
      fileSha256: "0".repeat(64),
    }],
    diagnostics,
  };
  const current = AutoMovieEngineCaptureRecord.observe(journal);
  const reloaded = AutoMovieEngineCaptureRecord.observe(JSON.parse(JSON.stringify(journal)));
  assert.ok(current.success && current.value !== null);
  assert.ok(reloaded.success && reloaded.value !== null);
  assert.equal(current.value.coverage, diagnostics.coverage);
  assert.deepEqual(
    selectInspectionDiagnostics({ observations: reloaded.value, paths: ["dancer"] }),
    selectInspectionDiagnostics({ observations: current.value, paths: ["dancer"] }),
  );
  const priorCoverage = diagnostics.coverage.map((range) => {
    const { paths: _paths, basis: _basis, ...row } = range.coverage;
    return { ...range, coverage: row };
  });
  const older = AutoMovieEngineCaptureRecord.observe({
    ...journal, diagnostics: { ...diagnostics, coverage: priorCoverage },
  });
  assert.ok(older.success && older.value !== null);
  const selected = selectInspectionDiagnostics({ observations: older.value, paths: ["dancer"] });
  assert.equal(selected.coverage.length, 0);
  assert.equal(selected.episodes.length, 1);
  const [first] = priorCoverage;
  assert.ok(first !== undefined);
  for (const invalid of [{ paths: [null] }, { basis: "estimated" }]) {
    const refused = AutoMovieEngineCaptureRecord.observe({
      ...journal,
      diagnostics: {
        ...diagnostics,
        coverage: [{ ...first, coverage: { ...first.coverage, ...invalid } }],
      },
    });
    assert.ok(!refused.success && refused.value === null);
    assert.equal(refused.errors[0]?.cause, "malformed");
  }
});

void test("gives each coverage range the outcome of its own samples when the policy splits a continuing episode", () => {
  const sample = (frame: number, required: boolean, findings: readonly Diagnostics.IFinding[]): Diagnostics => ({
    scope: "shot",
    time: { filmTime: frame / 24, outputFrame: frame },
    coverage: [{ ...obligation, required, success: true }],
    findings,
  });
  // Frames 5 to 8 alternate optional and required checks; frames 6 and 7 see
  // the penetration, so one episode spans four one-frame coverage ranges.
  const observations: Diagnostics.IAudit = reduceInspectionEpisodes([
    sample(5, false, []),
    sample(6, true, [present]),
    sample(7, false, [present]),
    sample(8, true, []),
  ]);
  const selected = selectInspectionDiagnostics({ observations, paths: ["dancer"] });
  assert.deepEqual(
    selected.coverage.map(({ range, status }) => [range.first.outputFrame, range.last.outputFrame, status]),
    [
      [5, 5, "checked-clear"],
      [6, 6, "checked-with-findings"],
      [7, 7, "checked-with-findings"],
      [8, 8, "checked-clear"],
    ],
  );
});

void test("retains the witness's film time and checks coverage at the enclosing sample", () => {
  const sample: Diagnostics.ITime = { filmTime: 2, outputFrame: 48 };
  const witness: Diagnostics.ITime = { filmTime: 6.625 };
  const observations: Diagnostics.IAudit = reduceInspectionEpisodes([{
    scope: "wide",
    time: sample,
    coverage: [{ ...obligation, success: true }],
    findings: [{ ...present, witness: { ...present.witness, time: witness } }],
  }]);
  const [episode] = observations.episodes;
  assert.ok(episode !== undefined);
  assert.deepEqual([episode.first.time, episode.worst.time], [witness, witness]);
  assert.deepEqual([episode.firstSample, episode.last], [sample, sample]);
  const journal = {
    state: "complete",
    subject: { name: "placed" },
    rows: [{
      view: "film", pass: "beauty", time: { seconds: 2, frame: 48 },
      success: true, file: "frame.png", fileSha256: "0".repeat(64),
    }],
    diagnostics: observations,
  };
  const recorded = AutoMovieEngineCaptureRecord.observe(JSON.parse(JSON.stringify(journal)));
  assert.ok(recorded.success && recorded.value !== null);
  assert.deepEqual(
    selectInspectionDiagnostics({ observations: recorded.value, paths: ["dancer"] })
      .coverage.map(({ status }) => status),
    ["checked-with-findings"],
  );
  for (const firstSample of [{ filmTime: "invalid" }, { filmTime: 2.01 }]) {
    const refused = AutoMovieEngineCaptureRecord.observe({
      ...journal,
      diagnostics: { ...observations, episodes: [{ ...episode, firstSample }] },
    });
    assert.ok(!refused.success && refused.value === null);
    assert.equal(refused.errors[0]?.cause, "malformed");
  }
});
