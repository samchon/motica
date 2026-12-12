import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRenderBudget,
  IAutoMovieRenderBudgetAssessment,
  IAutoMovieRenderBudgetEvidence,
} from "@automovie/interface";

import { renderBudgetEvidence } from "./renderBudgetEvidence";

function assessment(
  shot: string,
  status: IAutoMovieRenderBudgetAssessment["status"],
): IAutoMovieRenderBudgetAssessment {
  return {
    shot,
    status,
    reason: null,
    report: null,
    inventory: null,
    mask: null,
    target: null,
  };
}

function evidence(
  assessments: IAutoMovieRenderBudgetAssessment[],
  budgets?: IAutoMovieRenderBudget[],
): IAutoMovieRenderBudgetEvidence {
  return renderBudgetEvidence({ tier: "final", budgets, assessments });
}

function budget(tier: string): IAutoMovieRenderBudget {
  return { version: 1, tier, limits: {} };
}

describe("renderBudgetEvidence", (): void => {
  test("orders shots by code unit and keeps the caller's records", (): void => {
    const b: IAutoMovieRenderBudgetAssessment = assessment("b", "within");
    const upper: IAutoMovieRenderBudgetAssessment = assessment("B", "within");
    const a: IAutoMovieRenderBudgetAssessment = assessment("a", "within");
    const result: IAutoMovieRenderBudgetEvidence = evidence([b, upper, a]);
    // "B" (0x42) sorts before "a" (0x61) by code unit, not by locale.
    assert.deepEqual(result.shots, [upper, a, b]);
    assert.equal(result.shots[0], upper);
  });

  test("reports the worst status in the order within, incomplete, not-run, over", (): void => {
    const order: IAutoMovieRenderBudgetAssessment["status"][] = [
      "within",
      "incomplete",
      "not-run",
      "over",
    ];
    for (const [index, worst] of order.entries())
      for (const lesser of order.slice(0, index + 1))
        assert.equal(
          evidence([assessment("x", lesser), assessment("y", worst)]).status,
          worst,
          `${lesser} with ${worst}`,
        );
  });

  test("reports not-run when no shot was assessed", (): void => {
    assert.equal(evidence([]).status, "not-run");
  });

  test("dedupes and sorts the declared tiers and tells whether this tier was budgeted", (): void => {
    const declared: IAutoMovieRenderBudgetEvidence = evidence(
      [],
      [budget("preview"), budget("final"), budget("preview")],
    );
    assert.deepEqual(declared.declaredTiers, ["final", "preview"]);
    assert.equal(declared.budgeted, true);
    const other: IAutoMovieRenderBudgetEvidence = evidence([], [budget("preview")]);
    assert.deepEqual([other.declaredTiers, other.budgeted], [["preview"], false]);
    const none: IAutoMovieRenderBudgetEvidence = evidence([]);
    assert.deepEqual([none.declaredTiers, none.budgeted], [[], false]);
  });

  test("addresses equal tuples alike whatever the input order", (): void => {
    const forward: IAutoMovieRenderBudgetEvidence = evidence([
      assessment("a", "within"),
      assessment("b", "over"),
    ]);
    const reverse: IAutoMovieRenderBudgetEvidence = evidence([
      assessment("b", "over"),
      assessment("a", "within"),
    ]);
    assert.equal(forward.digest, reverse.digest);
    assert.match(forward.digest, /^sha256:[0-9a-f]{64}$/);
  });

  test("changes the digest with the tier, a shot's status, the declared tiers or a report digest", (): void => {
    const base: string = evidence([assessment("a", "within")]).digest;
    assert.notEqual(evidence([assessment("a", "over")]).digest, base);
    assert.notEqual(evidence([assessment("a", "within")], [budget("preview")]).digest, base);
    assert.notEqual(
      renderBudgetEvidence({ tier: "preview", budgets: undefined, assessments: [assessment("a", "within")] }).digest,
      base,
    );
    const reported: IAutoMovieRenderBudgetAssessment = {
      ...assessment("a", "within"),
      report: {
        version: 1,
        protocol: "automovie.render-report.v1",
        tier: "final",
        status: "within",
        findings: [],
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
      },
    };
    assert.notEqual(evidence([reported]).digest, base);
  });

  test("stamps the protocol and tier", (): void => {
    const result: IAutoMovieRenderBudgetEvidence = evidence([]);
    assert.deepEqual(
      [result.version, result.protocol, result.tier],
      [1, "automovie.render-budget-evidence.v1", "final"],
    );
  });
});
