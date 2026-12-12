import type {
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { create } from "../../curve/engineViewOutline/create";

/** Admit one outline curve, attaching its source identity to a failure. */
export function curve(
  outline: IAutoMovieViewPart.IOutline,
  ends: IAutoMovieViewOutline.IEnds,
  name: string,
  findings: IAutoMovieViewOutline.IError[],
  path: string = "$input",
): IAutoMovieViewOutline.IOutline | null {
  const result: IAutoMovieViewOutline.IResult = create(outline, ends);
  if (result.warnings !== undefined) result.warnings.forEach(append);
  if (!result.success) {
    result.errors.forEach(append);
    return null;
  }
  return result.value;

  function append(finding: IAutoMovieViewOutline.IError): void {
    findings.push({
      ...finding,
      path: finding.path === "$input.ends" && path !== "$input"
        ? "$input.pole"
        : `${path}${finding.path.slice("$input".length)}`,
      reason: `${name}: ${finding.reason}`,
    });
  }
}
