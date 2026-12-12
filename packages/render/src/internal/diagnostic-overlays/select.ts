import type {
  IAutoMovieError,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAutoMovieRenderInspectionDiagnosticsProps } from "../../scene/IAutoMovieRenderInspectionDiagnosticsProps";
import { COLOR } from "./COLOR";
import type { ICreateInspectionDiagnosticOverlayWitness } from "./ICreateInspectionDiagnosticOverlayWitness";
import { POSSIBLE_COLOR } from "./POSSIBLE_COLOR";

/**
 * Give the current sample's located error and warning witnesses their colours.
 */
export function select(
  diagnostics: IAutoMovieInspectionDiagnostics | undefined,
  validation?: IAutoMovieRenderInspectionDiagnosticsProps["validation"],
  filmTime?: number,
  holdMotionWitnesses?: true,
): ICreateInspectionDiagnosticOverlayWitness[] {
  const out: ICreateInspectionDiagnosticOverlayWitness[] = [];
  function append(
    point: IAutoMovieVector3,
    severity: IAutoMovieError["severity"],
    confirmed: boolean,
    motion: boolean,
  ): void {
    const error: boolean = severity === "error" && confirmed;
    out.push({
      point,
      color: error ? COLOR : POSSIBLE_COLOR,
      ...(severity === "warning" && { warning: true }),
      ...(error && motion && { fill: true }),
    });
  }

  const second: number | undefined = diagnostics?.time.filmTime ?? filmTime;
  for (const finding of diagnostics?.findings ?? []) {
    const { point, time } = finding.witness;
    // The prepared motion reader has already assigned its point to a sample.
    if (
      point !== undefined &&
      (time === undefined ||
        time.filmTime === second ||
        finding.check === "motion-refusal" ||
        finding.check === "acting-rhythm")
    )
      append(
        point,
        finding.category,
        finding.confidence === "confirmed",
        finding.check === "motion-refusal",
      );
  }

  function appendValidation(findings: readonly IAutoMovieError[] | undefined): void {
    for (const { domain, location, severity } of findings ?? []) {
      const motion: boolean = domain === "motion" || domain === "route";
      if (
        location?.point !== undefined &&
        (location.filmTime === undefined ||
          location.filmTime === second ||
          (holdMotionWitnesses === true && motion && severity === "error"))
      )
        append(location.point, severity, true, motion);
    }
  }
  if (validation !== undefined) {
    if (!validation.success) appendValidation(validation.errors);
    appendValidation(validation.warnings);
  }
  return out;
}
