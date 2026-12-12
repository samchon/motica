import type {
  IAutoMovieConstraintError,
  IAutoMovieInspectionDiagnostics,
} from "@automovie/interface";

/** Preserve inspection-mark admission findings beside the independently drawn marks. */
export function appendInspectionMarkFindings(
  packet: IAutoMovieInspectionDiagnostics | undefined,
  scope: string,
  time: IAutoMovieInspectionDiagnostics.ITime,
  findings: readonly IAutoMovieConstraintError[],
): IAutoMovieInspectionDiagnostics | undefined {
  if (findings.length === 0) return packet;
  const check: string = "inspection-mark";
  const diagnostics: IAutoMovieInspectionDiagnostics.IFinding[] = [];
  const coverage: IAutoMovieInspectionDiagnostics.ICoverage[] = [];
  for (const [index, source] of findings.entries()) {
    const key: string = `${source.path}#${index}`;
    diagnostics.push({
      check,
      key,
      code: source.kind,
      paths: [],
      category: source.severity,
      confidence: "confirmed",
      message: source.reason,
      witness: {
        ...(source.location?.point === undefined ? {} : { point: source.location.point }),
        ...(source.location?.filmTime === undefined ? {} : { time: { filmTime: source.location.filmTime } }),
      },
      source,
    });
    coverage.push({ check, key, required: false, success: true });
  }
  return {
    scope: packet?.scope ?? scope,
    time: packet?.time ?? time,
    findings: [...(packet?.findings ?? []), ...diagnostics],
    coverage: [...(packet?.coverage ?? []), ...coverage],
  };
}
