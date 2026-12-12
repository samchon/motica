import type { IAutoMovieMotionHumanVerdicts } from "@automovie/interface";

/** Report timing faults separately from measurements over their bound. */
export function describeHumanMotionVerdict(
  report: IAutoMovieMotionHumanVerdicts.IReport,
): string {
  if (report.clean) return "clean";
  const findings: string[] = report.findings
    .map((f: IAutoMovieMotionHumanVerdicts.IFinding): string => {
      const place: string =
        f.act === "" ? f.subject : `${f.subject}.${f.act}#${f.instance}`;
      return f.check === "timing"
        ? `${place} timing ${f.where}`
        : `${place} ${f.check} ${f.value.toFixed(4)} over ${f.limit} at ${f.time.toFixed(2)} s (${f.where})`;
    });
  return [...findings, ...(report.errors ?? []).map((error): string => `${error.path}: ${error.reason}`)]
    .join("; ");
}
