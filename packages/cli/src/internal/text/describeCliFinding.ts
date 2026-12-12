import type { IAutoMovieError } from "@automovie/interface";

/** Describe an actionable SDK finding with its authored path and any film address. */
export function describeCliFinding(finding: IAutoMovieError): string {
  const subject: string | undefined = finding.location?.subject;
  const seconds: number | undefined = finding.location?.filmTime;
  const location: string =
    finding.path +
    (subject === undefined || subject === finding.path ? "" : ` for ${subject}`) +
    (seconds === undefined ? "" : ` at ${seconds} s`);
  return `${finding.severity} ${location}\n  ${finding.reason}\n  ${finding.fix}`;
}
