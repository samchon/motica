import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieRenderMetric,
  IAutoMovieRenderAnalysisGap,
  IAutoMovieRenderBudgetAssessment,
  IAutoMovieRenderBudgetEvidence,
  IAutoMovieRenderFinding,
  IAutoMovieRenderInventory,
  IAutoMovieRenderReport,
} from "@automovie/interface";

import { renderBudgetRefusal } from "./renderBudgetRefusal";

function assessment(
  shot: string,
  status: IAutoMovieRenderBudgetAssessment["status"],
  extra: Partial<IAutoMovieRenderBudgetAssessment> = {},
): IAutoMovieRenderBudgetAssessment {
  return {
    shot,
    status,
    reason: null,
    report: null,
    inventory: null,
    mask: null,
    target: null,
    ...extra,
  };
}

function evidence(
  ...shots: IAutoMovieRenderBudgetAssessment[]
): IAutoMovieRenderBudgetEvidence {
  return {
    version: 1,
    protocol: "automovie.render-budget-evidence.v1",
    tier: "final",
    declaredTiers: ["final"],
    budgeted: true,
    status: "within",
    shots,
    digest: "sha256:evidence",
  };
}

function finding(
  metric: AutoMovieRenderMetric,
  status: IAutoMovieRenderFinding["status"],
  recovery: string | null,
): IAutoMovieRenderFinding {
  return {
    metric,
    status,
    measured: 2,
    limit: 1,
    excess: 1,
    contributors: [],
    omittedContributors: 0,
    omittedCost: 0,
    recovery,
  };
}

function report(findings: IAutoMovieRenderFinding[]): IAutoMovieRenderReport {
  return {
    version: 1,
    protocol: "automovie.render-report.v1",
    tier: "final",
    status: "over",
    findings,
    mask: "sha256:mask",
    target: {
      protocol: "automovie.render-target.v2",
      textureDigest: "sha256:textures",
      renderer: { api: "webgl2", vendor: "fixture", device: "fixture" },
      settings: {
        width: 640,
        height: 360,
        pixelRatio: 1,
        shadows: true,
        shadowType: "pcf",
        toneMapping: "none",
        exposure: 1,
      },
      assets: [],
      digest: "sha256:target",
    },
    digest: "sha256:report",
  };
}

function inventory(gaps: IAutoMovieRenderAnalysisGap[]): IAutoMovieRenderInventory {
  return {
    version: 1,
    models: [],
    textures: [],
    instanceSets: [],
    totals: {
      triangles: null,
      vertices: null,
      drawCalls: null,
      materials: null,
      textures: null,
      textureBytes: null,
      geometryBytes: null,
      lights: null,
      shadowMaps: null,
      nodes: null,
      instanceSets: null,
      instanceSlots: null,
      instanceChunks: null,
      fluidCells: null,
      fluidParticles: null,
    },
    owners: [],
    gaps,
  };
}

function gap(metric: AutoMovieRenderMetric, reason: string, remedy: string): IAutoMovieRenderAnalysisGap {
  return { metric, status: "unsupported", reason, remedy };
}

describe("renderBudgetRefusal", (): void => {
  test("returns null when no shot is over and no texture bound is missing", (): void => {
    assert.equal(renderBudgetRefusal(evidence()), null);
    assert.equal(
      renderBudgetRefusal(
        evidence(
          assessment("a", "within"),
          assessment("b", "incomplete"),
          assessment("c", "not-run"),
          assessment("d", "incomplete", { inventory: inventory([gap("triangles", "r", "m")]) }),
        ),
      ),
      null,
    );
  });

  test("names an over shot that carries no over finding", (): void => {
    assert.equal(
      renderBudgetRefusal(evidence(assessment("a", "within"), assessment("b", "over"))),
      'Render tier "final" is over budget in 1 shot(s): b: the assessment recorded no over-limit finding to recover from',
    );
  });

  test("lists only the over findings' recoveries, in finding order, per over shot", (): void => {
    const b: IAutoMovieRenderBudgetAssessment = assessment("b", "over", {
      report: report([
        finding("drawCalls", "over", "merge the crowd"),
        finding("lights", "within", "never shown"),
        finding("triangles", "over", "lower the hero tier"),
      ]),
    });
    const c: IAutoMovieRenderBudgetAssessment = assessment("c", "over", {
      report: report([finding("textures", "over", "share the atlas")]),
    });
    assert.equal(
      renderBudgetRefusal(evidence(b, c)),
      'Render tier "final" is over budget in 2 shot(s): b: merge the crowd; lower the hero tier | c: share the atlas',
    );
  });

  test("names each shot whose texture count or bytes went unbounded, with reason and remedy", (): void => {
    const a: IAutoMovieRenderBudgetAssessment = assessment("a", "incomplete", {
      inventory: inventory([
        gap("textureBytes", "compressed size unknown", "declare the format"),
        gap("triangles", "never shown", "never shown"),
        gap("textures", "video texture", "bound the frame count"),
      ]),
    });
    assert.equal(
      renderBudgetRefusal(evidence(a)),
      'Render tier "final" has no safe resident texture bound in 1 shot(s): a: compressed size unknown; declare the format; video texture; bound the frame count',
    );
  });

  test("keeps both the over-budget and the texture message, over first", (): void => {
    const over: IAutoMovieRenderBudgetAssessment = assessment("b", "over", {
      inventory: inventory([gap("textures", "unknown", "declare")]),
    });
    assert.equal(
      renderBudgetRefusal(evidence(over)),
      'Render tier "final" is over budget in 1 shot(s): b: the assessment recorded no over-limit finding to recover from\n' +
        'Render tier "final" has no safe resident texture bound in 1 shot(s): b: unknown; declare',
    );
  });
});
