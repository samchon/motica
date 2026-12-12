import type {
  IAutoMovieReconstructRecovery,
  IAutoMovieRecoveryDomainLedger,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryOptions,
  IAutoMovieRecoveryReconstructedModel,
  IAutoMovieRecoveryReconstruction,
  IAutoMovieRecoveryResult,
  IAutoMovieRecoveryTensorFamiliesInput,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { recoveryFinding } from "../operation-results/recoveryFinding";
import { recoverySectionFindings } from "../operation-results/recoverySectionFindings";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import {
  convertRecoveryCurveBundle,
} from "../curve-conversion/convertRecoveryCurveBundle";
import { describeRecoveryDomains } from "./describeRecoveryDomains";
import { reconstructRecovery } from "./reconstructRecovery";

/**
 * Reconstruct saved cubic and domain coefficients without access to source
 * geometry. Hermite input is converted to the same Bernstein engine
 * coefficients using its saved phase widths; finite arithmetic may round
 * handles. The result names the contour operator, so no other triangulator
 * stands in for it. Local unsupported incidence remains a
 * partial usable result; strip quality diagnostics do not discard finite
 * geometry or certify smoothness.
 */
export function reconstructRecoveryModel(
  input: IAutoMovieReconstructRecovery.IModelInput,
  options: IAutoMovieRecoveryOptions = {},
): IAutoMovieRecoveryResult<IAutoMovieRecoveryReconstructedModel> {
  const operator: IAutoMovieRecoveryResult<never>["operator"] = "contour-v1";
  const cancellation: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  try {
    if (pollRecoveryCancellation(cancellation))
      return terminateRecovery(operator, "cancelled", ["Cancelled before reconstruction"]);
    if (input.loft.intervals === undefined)
      return terminateRecovery(
        operator,
        "refused",
        [
          "A saved cubic bundle with explicit interval incidence is required",
        ],
      );

    const canonical: IAutoMovieRecoveryTensorFamiliesInput =
      convertRecoveryCurveBundle(input, "bezier");
    options.onProgress?.("reconstruction", 0, 1);
    if (pollRecoveryCancellation(cancellation))
      return terminateRecovery(operator, "cancelled", ["Cancelled before reconstruction"]);
    const value: IAutoMovieRecoveryReconstruction = reconstructRecovery(
      canonical,
      { observeWork: options.observeWork },
    );
    let cancelled: boolean = pollRecoveryCancellation(cancellation);
    if (!cancelled) {
      options.onProgress?.("reconstruction", 1, 1);
      cancelled = pollRecoveryCancellation(cancellation);
    }
    const membership: IAutoMovieRecoveryDomainLedger = describeRecoveryDomains(
      canonical,
      value,
    );
    const diagnostics: string[] = [
      ...value.diagnostics,
      ...membership.diagnostics,
    ];
    const contourFindings: readonly IAutoMovieRecoveryError.IGeometry[] = value.contourFindings ?? [];
    const findings: IAutoMovieRecoveryError[] = [
      ...contourFindings,
      ...recoverySectionFindings(canonical.reports, "reports"),
    ];
    const omitted: boolean =
      input.topologyGaps.length > 0 ||
      input.unconsumedEvents.length > 0 ||
      canonical.reports.some(
        (report: (typeof canonical.reports)[number]): boolean =>
          report.open.length > 0 || report.isolatedContactsMm.length > 0,
      );
    const complete: boolean | undefined = input.coverage?.complete;
    const partial: boolean =
      complete === false ||
      omitted ||
      membership.diagnostics.length > 0 ||
      membership.unattributed.length > 0 ||
      membership.members.some(
        (member: IAutoMovieRecoveryDomainLedger["members"][number]): boolean =>
          member.admitted !== true,
      ) ||
      value.unresolved.length > 0 ||
      contourFindings.length > 0 ||
      value.tensorReports.some(
        (report: (typeof value.tensorReports)[number]): boolean =>
          !report.complete,
      ) ||
      value.analyticReports.some(
        (report: (typeof value.analyticReports)[number]): boolean =>
          !report.admitted ||
          !report.complete ||
          !report.observationComplete ||
          report.unrepresentedDomains.length > 0,
      );
    if (cancelled)
      findings.push(recoveryFinding(operator, "cancelled", "Cancelled before publication"));
    const result: IAutoMovieRecoveryResult<IAutoMovieRecoveryReconstructedModel> = completeRecovery(
      operator,
      partial ? "partial" : "complete",
      { ...value, membership },
      diagnostics,
      findings,
    );
    if (!result.success && value.model.parts.length === 0 && value.construction.length === 0)
      return { ...result, type: cancelled ? "cancelled" : "refused", value: null };
    return result;
  } catch (failure: unknown) {
    return terminateRecovery(
      operator,
      cancellation.requested ? "cancelled" : "failed",
      [
        failure instanceof Error ? failure.message : String(failure),
      ],
    );
  }
}
