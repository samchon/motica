import type {
  AutoMovieRecoveryCurveData,
  AutoMovieRecoveryCurveFormat,
  IAutoMovieRecoveryError,
  IAutoMoviePolylineFit,
  IAutoMoviePolylineFitInput,
  IAutoMovieRecoveryObservationOptions,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { recoveryFinding } from "../operation-results/recoveryFinding";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import {
  convertRecoveryCurveBundle,
} from "../curve-conversion/convertRecoveryCurveBundle";
import { fitRecoveryBezierPolyline } from "./fitRecoveryBezierPolyline";

/**
 * Fit one named, ordered millimetre polyline using its declared corners and
 * closure.
 */
export function observeRecoveryPolyline<
  Format extends AutoMovieRecoveryCurveFormat,
>(
  input: IAutoMoviePolylineFitInput,
  options: Pick<
    IAutoMovieRecoveryObservationOptions<Format>,
    "curveFormat" | "cancelled" | "onProgress"
  >,
): IAutoMovieRecoveryResult<
  AutoMovieRecoveryCurveData<IAutoMoviePolylineFit, Format>
> {
  const operator: IAutoMovieRecoveryResult<never>["operator"] =
    "ordered-polyline-v1";
  const cancellation: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  try {
    if (pollRecoveryCancellation(cancellation))
      return terminateRecovery(operator, "cancelled", ["Cancelled before fitting"]);
    if (!input.name.trim())
      return {
        ...refuseRecoveryAdmission(
          "$input.name", input.name,
          "A named ordered physical polyline.",
          "A named ordered physical polyline, declared closure/corners and supported coefficient basis are required",
          "Supply the identity of the registered physical observations.",
        ),
        operator,
        type: "refused",
      };

    options.onProgress?.("polyline-fit", 0, 1);
    if (pollRecoveryCancellation(cancellation))
      return terminateRecovery(operator, "cancelled", ["Cancelled before fitting"]);
    const fitted: ReturnType<typeof fitRecoveryBezierPolyline> = fitRecoveryBezierPolyline(input);
    if (!fitted.success && fitted.value === null)
      return { ...fitted, value: null, operator, type: "refused" };
    const fit: IAutoMoviePolylineFit = fitted.value!;
    const value: AutoMovieRecoveryCurveData<IAutoMoviePolylineFit, Format> =
      convertRecoveryCurveBundle(fit, options.curveFormat);
    let cancelled: boolean = pollRecoveryCancellation(cancellation);
    if (!cancelled && fitted.success) {
      options.onProgress?.("polyline-fit", 1, 1);
      cancelled = pollRecoveryCancellation(cancellation);
    }
    const findings: IAutoMovieRecoveryError[] = [...(fitted.warnings ?? [])];
    if (!fitted.success) findings.push(...fitted.errors);
    if (cancelled)
      findings.push(recoveryFinding(operator, "cancelled", "Cancelled before coefficient return"));
    return completeRecovery(
      operator,
      fit.toleranceMet ? "complete" : "partial",
      value,
      fit.toleranceMet
        ? []
        : ["The requested finite-polyline tolerance remains unresolved"],
      findings,
    );
  } catch (error) {
    return terminateRecovery(
      operator,
      cancellation.requested ? "cancelled" : "failed",
      [error instanceof Error ? error.message : String(error)],
    );
  }
}
