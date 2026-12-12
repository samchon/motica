import type {
  IAutoMovieError,
  IAutoMovieProductionCheckValidation,
} from "@automovie/interface";

/** State the actionable reasons, plus known subject and time, in check output. */
export function describeProductionValidation(
  result: IAutoMovieProductionCheckValidation.IResult,
): string {
  const findings: readonly IAutoMovieError[] = [
    ...(result.success ? [] : result.errors),
    ...(result.warnings ?? []),
  ];
  if (findings.length === 0)
    return result.success ? "Validation passed." : "Validation failed without a reported finding.";
  return findings.map((finding: IAutoMovieError): string => {
    const subject: string = finding.location?.subject ?? finding.path;
    const seconds: number | undefined = finding.location?.filmTime;
    const location: string = seconds === undefined ? subject : `${subject} at ${seconds} s`;
    return `${finding.severity} ${location}. ${finding.reason}. ${finding.fix}.`;
  }).join("\n  ");
}
