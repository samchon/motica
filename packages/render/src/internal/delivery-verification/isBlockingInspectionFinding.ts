import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

/** Block confirmed errors from delivery checks and structural inspection. */
export function isBlockingInspectionFinding(
  finding: IAutoMovieInspectionDiagnostics.IFinding,
): boolean {
  return finding.confidence === "confirmed" && finding.category === "error" &&
    finding.check !== "motion-refusal" && finding.check !== "acting-rhythm";
}
