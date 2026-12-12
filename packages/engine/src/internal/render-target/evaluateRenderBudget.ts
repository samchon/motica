import {
  AutoMovieRenderMetric,
  IAutoMovieRenderAnalysisGap,
  IAutoMovieRenderBudget,
  IAutoMovieRenderContributor,
  IAutoMovieRenderFinding,
  IAutoMovieRenderInventory,
  IAutoMovieRenderTarget,
  IAutoMovieSemanticMask,
  type IAutoMovieConstraintError,
  type IAutoMovieEvaluateRenderBudget,
  type IAutoMovieRenderReport,
  type IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineRenderMetrics } from "../../render/AutoMovieEngineRenderMetrics";
import { AutoMovieEngineRenderReportMaxContributors } from "../../render/AutoMovieEngineRenderReportMaxContributors";
import { digestRenderText } from "../render-id-encoding/digestRenderText";
import { evaluateRenderTargetBudget } from "./evaluateRenderTargetBudget";

export function evaluateRenderBudget(
  props: IAutoMovieEvaluateRenderBudget.IProps,
): IAutoMovieResult<IAutoMovieRenderReport, IAutoMovieConstraintError, null> {
  const {
    inventory,
    budget,
    mask,
    target,
  }: {
    inventory: IAutoMovieRenderInventory;
    budget: IAutoMovieRenderBudget | null;
    mask: IAutoMovieSemanticMask;
    target: IAutoMovieRenderTarget;
    maxContributors?: number;
  } = props;
  const limit: number =
    props.maxContributors ?? AutoMovieEngineRenderReportMaxContributors;
  const errors: IAutoMovieConstraintError[] = [];
  if (limit < 1)
    errors.push({
      domain: "constraint", kind: "range", severity: "error",
      path: "$input.maxContributors", value: limit,
      expected: "A contributor bound of at least 1.",
      reason: `render report contributor bound must be at least 1, but was ${limit}`,
      fix: "Use a positive contributor limit or omit the override.",
    });
  for (const [metric, value] of Object.entries(budget?.limits ?? {}))
    if (value < 0)
      errors.push({
        domain: "constraint", kind: "range", severity: "error",
        path: `$input.budget.limits.${metric}`, value,
        expected: "A render budget limit at or above zero.",
        reason: `render budget limit for "${metric}" must be at or above zero, but was ${value}`,
        fix: "Set a nonnegative limit for this metric or omit it from the budget.",
      });
  if (errors.length > 0) return { success: false, value: null, errors };

  const gaps: Map<AutoMovieRenderMetric, IAutoMovieRenderAnalysisGap> = new Map(
    inventory.gaps.map(
      (
        gap: IAutoMovieRenderAnalysisGap,
      ): [AutoMovieRenderMetric, IAutoMovieRenderAnalysisGap] => [
        gap.metric,
        gap,
      ],
    ),
  );
  const findings: IAutoMovieRenderFinding[] = AutoMovieEngineRenderMetrics.map(
    (
      metric:
        | "triangles"
        | "vertices"
        | "drawCalls"
        | "materials"
        | "textures"
        | "textureBytes"
        | "geometryBytes"
        | "lights"
        | "shadowMaps"
        | "nodes"
        | "instanceSets"
        | "instanceSlots"
        | "instanceChunks"
        | "fluidCells"
        | "fluidParticles",
    ): IAutoMovieRenderFinding =>
      evaluateRenderTargetBudget({ metric, inventory, budget, gap: gaps.get(metric), limit }),
  );
  const status: "within" | "over" | "incomplete" = findings.some(
    (finding: IAutoMovieRenderFinding): boolean => finding.status === "over",
  )
    ? "over"
    : findings.some(
          (finding: IAutoMovieRenderFinding): boolean =>
            finding.status === "unsupported" || finding.status === "not-run",
        )
      ? "incomplete"
      : "within";
  const report: IAutoMovieRenderReport = {
    version: 1,
    protocol: "automovie.render-report.v1",
    tier: budget === null ? "unbudgeted" : budget.tier,
    status,
    findings,
    mask: mask.digest,
    target,
    digest: digestRenderText(
      JSON.stringify([
        "automovie.render-report.v1",
        budget === null ? "unbudgeted" : budget.tier,
        status,
        findings.map((finding: IAutoMovieRenderFinding): unknown[] => [
          finding.metric,
          finding.status,
          finding.measured,
          finding.limit,
          finding.excess,
          finding.contributors.map(
            (
              contributor: IAutoMovieRenderContributor,
            ): [string, string, number] => [
              contributor.owner,
              contributor.source,
              contributor.cost,
            ],
          ),
          finding.omittedContributors,
          finding.omittedCost,
          finding.recovery,
        ]),
        mask.digest,
        target.digest,
      ]),
    ),
  };
  return { success: true, value: report };
}
