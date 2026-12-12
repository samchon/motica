import {
  AutoMovieAnalysisDomain,
  IAutoMovieAnalysisDomainRollup,
  IAutoMovieAnalysisGap,
  IAutoMovieAnalysisMetric,
  IAutoMovieAnalysisReport,
  IAutoMovieConstraintViolation,
  IAutoMovieConstraintValidation,
  type IAutoMovieSummarizeAnalysis,
} from "@automovie/interface";

import { AutoMovieEngineAnalysisDomains } from "../../analysis/AutoMovieEngineAnalysisDomains";
import { AutoMovieEngineAnalysisReportMaxGaps } from "../../analysis/AutoMovieEngineAnalysisReportMaxGaps";
import { digestRenderText } from "../render-id-encoding/digestRenderText";
import { withArticle } from "../text-phrasing/withArticle";
import { validateAnalysisRun } from "./validateAnalysisRun";

export function summarizeAnalysis(
  props: IAutoMovieSummarizeAnalysis.IProps,
): IAutoMovieAnalysisReport {
  if (props.revision.trim().length === 0)
    throw new Error(
      "an analysis report must state the design revision it is about",
    );
  const bound: number = props.maxGaps ?? AutoMovieEngineAnalysisReportMaxGaps;
  if (
    bound < 1 ||
    bound > Number.MAX_SAFE_INTEGER ||
    Math.floor(bound) !== bound
  )
    throw new Error(
      `analysis report gap bound must be a positive safe integer, but was ${bound}`,
    );
  if (props.required.length === 0)
    throw new Error(
      "an analysis report must require at least one domain; a report over nothing cannot clear anything",
    );

  const required: Set<AutoMovieAnalysisDomain> =
    new Set<AutoMovieAnalysisDomain>(props.required);

  const rollups: Map<AutoMovieAnalysisDomain, IAutoMovieAnalysisDomainRollup> =
    new Map<AutoMovieAnalysisDomain, IAutoMovieAnalysisDomainRollup>(
      AutoMovieEngineAnalysisDomains.map(
        (
          domain: AutoMovieAnalysisDomain,
        ): [AutoMovieAnalysisDomain, IAutoMovieAnalysisDomainRollup] => [
          domain,
          {
            domain,
            runs: 0,
            solved: 0,
            unsupported: 0,
            notRun: 0,
            stale: 0,
            metrics: 0,
            measured: 0,
            meets: 0,
            misses: 0,
            required: required.has(domain),
          },
        ],
      ),
    );
  const listed: IAutoMovieAnalysisGap[] = [];
  let total: number = 0;
  function gap(entry: IAutoMovieAnalysisGap): void {
    ++total;
    if (listed.length < bound) listed.push(entry);
  }
  const seen: Set<string> = new Set<string>();
  for (const run of props.runs) {
    const validated: IAutoMovieConstraintValidation = validateAnalysisRun({
      run,
    });
    if (validated.success === false) {
      const first: IAutoMovieConstraintViolation = validated.errors[0]!;
      throw new Error(
        `analysis run "${run.id}" cannot be reported at ${first.path}: ${first.expected}`,
      );
    }
    if (seen.has(run.id))
      throw new Error(`analysis run id "${run.id}" is reported more than once`);
    seen.add(run.id);
    const rollup: IAutoMovieAnalysisDomainRollup = rollups.get(run.domain)!;
    ++rollup.runs;
    if (run.inputRevision !== props.revision) {
      ++rollup.stale;
      gap({
        run: run.id,
        domain: run.domain,
        metric: null,
        status: "not-run",
        reason: `run "${run.id}" read design revision "${run.inputRevision}" while the design is at "${props.revision}"`,
        remedy: `re-run the ${run.domain} analysis against revision "${props.revision}"`,
      });
      continue;
    }
    if (!run.outcome.success) {
      if (run.outcome.type === "unsupported") ++rollup.unsupported;
      else ++rollup.notRun;
      gap({
        run: run.id,
        domain: run.domain,
        metric: null,
        status: run.outcome.type,
        reason: run.outcome.reason,
        remedy: run.outcome.remedy,
      });
      continue;
    }
    ++rollup.solved;
    run.outcome.metrics.forEach((metric: IAutoMovieAnalysisMetric): void => {
      ++rollup.metrics;
      if (metric.value === null) {
        gap({
          run: run.id,
          domain: run.domain,
          metric: metric.key,
          status: metric.status === "unsupported" ? "unsupported" : "not-run",
          reason: metric.gap!.reason,
          remedy: metric.gap!.remedy,
        });
        return;
      }
      ++rollup.measured;
      if (metric.status === "meets") ++rollup.meets;
      else if (metric.status === "misses") ++rollup.misses;
    });
  }

  for (const domain of AutoMovieEngineAnalysisDomains) {
    const rollup: IAutoMovieAnalysisDomainRollup = rollups.get(domain)!;
    if (rollup.required && rollup.runs === 0)
      gap({
        run: null,
        domain,
        metric: null,
        status: "not-run",
        reason: `the production requires ${withArticle(domain)} answer and no run was submitted`,
        remedy: `run ${withArticle(domain)} analysis against revision "${props.revision}", or stop requiring the domain`,
      });
  }

  const domains: IAutoMovieAnalysisDomainRollup[] =
    AutoMovieEngineAnalysisDomains.map(
      (domain: AutoMovieAnalysisDomain): IAutoMovieAnalysisDomainRollup =>
        rollups.get(domain)!,
    );
  const status: IAutoMovieAnalysisReport["status"] = domains.some(
    (rollup: IAutoMovieAnalysisDomainRollup): boolean => rollup.misses > 0,
  )
    ? "misses"
    : total > 0
      ? "incomplete"
      : "meets";
  const report: Omit<IAutoMovieAnalysisReport, "digest"> = {
    version: 1,
    protocol: "automovie.analysis-report.v1",
    status,
    revision: props.revision,
    domains,
    gaps: listed,
    omittedGaps: total - listed.length,
  };
  return {
    ...report,
    digest: digestRenderText(
      [
        JSON.stringify([
          report.protocol,
          report.version,
          report.status,
          report.revision,
        ]),
        ...domains.map((rollup: IAutoMovieAnalysisDomainRollup): string =>
          JSON.stringify([
            rollup.domain,
            rollup.runs,
            rollup.solved,
            rollup.unsupported,
            rollup.notRun,
            rollup.stale,
            rollup.metrics,
            rollup.measured,
            rollup.meets,
            rollup.misses,
            rollup.required,
          ]),
        ),
        ...listed.map((entry: IAutoMovieAnalysisGap): string =>
          JSON.stringify([
            entry.run,
            entry.domain,
            entry.metric,
            entry.status,
            entry.reason,
            entry.remedy,
          ]),
        ),
        JSON.stringify(report.omittedGaps),
      ].join("\n"),
    ),
  };
}
