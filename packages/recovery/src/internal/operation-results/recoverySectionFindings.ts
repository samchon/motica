import type { IAutoMovieRecoveryError, IAutoMovieRecoverySectionReport } from "@automovie/interface";

/** Address each finding at the section or saved report that supplied it. */
export function recoverySectionFindings(
  reports: readonly IAutoMovieRecoverySectionReport[],
  field: "reports" | "sections",
): IAutoMovieRecoveryError[] {
  return reports.flatMap((report: IAutoMovieRecoverySectionReport, index: number): IAutoMovieRecoveryError[] =>
    (report.findings ?? []).map((finding: IAutoMovieRecoveryError): IAutoMovieRecoveryError => ({
      ...finding,
      path: finding.path.replace(/^\$input/, `$input.${field}[${index}]`),
    })),
  );
}
