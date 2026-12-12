import type {
  AutoMovieRecoveryBudgetCallback,
  AutoMovieRecoveryCurveData,
  AutoMovieRecoveryCurveFormat,
  IAutoMovieRecoveryDefaultObservationOptions,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryInput,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoveryObservationOptions,
  IAutoMovieRecoveryOptions,
  IAutoMovieRecoveryResult,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { recoverySectionFindings } from "../operation-results/recoverySectionFindings";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import { recoveryCancellation } from "../cancellation/recoveryCancellation";
import { interruptedRecovery } from "../operation-results/interruptedRecovery";
import {
  convertRecoveryCurveBundle,
} from "../curve-conversion/convertRecoveryCurveBundle";
import {
  extractRecoveryMeshSections,
} from "../section-connectivity/extractRecoveryMeshSections";

/**
 * Observe a registered mesh and return source-free cubic coefficients and
 * incidence. Inputs are borrowed and remain unchanged. Numerical fitting
 * failures are reported by the observation owner; unsupported local components
 * retain their diagnostics. No original position, triangle, normal or rig array
 * enters the returned bundle. curveFormat selects every nested cubic basis;
 * omitted means bezier. Conversion retains original phase widths and binary64
 * arithmetic limitations. onSourceLineage optionally observes copied original
 * face incidence during fitting; those provisional acquisition records never
 * enter the source-free result. Observer exceptions fail the operation, and
 * cooperative cancellation stops further delivery.
 */
export function observeRecovery<Format extends AutoMovieRecoveryCurveFormat>(
  input: IAutoMovieRecoveryInput,
  options: IAutoMovieRecoveryObservationOptions<Format>,
): IAutoMovieRecoveryResult<
  AutoMovieRecoveryCurveData<IAutoMovieRecoveryMeshSections, Format>
>;

export function observeRecovery(
  input: IAutoMovieRecoveryInput,
  options?: IAutoMovieRecoveryDefaultObservationOptions,
): IAutoMovieRecoveryResult<IAutoMovieRecoveryMeshSections>;

export function observeRecovery(
  input: IAutoMovieRecoveryInput,
  options: IAutoMovieRecoveryOptions,
): IAutoMovieRecoveryResult<
  AutoMovieRecoveryCurveData<
    IAutoMovieRecoveryMeshSections,
    AutoMovieRecoveryCurveFormat
  >
>;

export function observeRecovery(
  input: IAutoMovieRecoveryInput,
  options: IAutoMovieRecoveryOptions = {},
): IAutoMovieRecoveryResult<unknown> {
  const operator: IAutoMovieRecoveryResult<never>["operator"] = "contour-v1";
  const cancellation: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  try {
    if (pollRecoveryCancellation(cancellation))
      return interruptedRecovery(operator, recoveryCancellation("mesh-observation"));

    const extracted: ReturnType<typeof extractRecoveryMeshSections> =
      extractRecoveryMeshSections(
        input,
        (phase: string, completed: number, total: number): AutoMovieRecoveryBudgetCallback.ICheckpointStatus => {
          if (pollRecoveryCancellation(cancellation))
            return recoveryCancellation(phase);
          options.onProgress?.(phase, completed, total);
          return pollRecoveryCancellation(cancellation) ? recoveryCancellation(phase) : undefined;
        },
        options.sectionLimit,
        options.onSourceLineage === undefined
          ? undefined
          : (observation: IAutoMovieRecoverySourceLineage): AutoMovieRecoveryBudgetCallback.ICheckpointStatus => {
              if (pollRecoveryCancellation(cancellation))
                return recoveryCancellation("source-lineage");
              options.onSourceLineage!(observation);
              return pollRecoveryCancellation(cancellation) ? recoveryCancellation("source-lineage") : undefined;
            },
      );
    function coefficients(value: IAutoMovieRecoveryMeshSections): unknown {
      return options.curveFormat === undefined || options.curveFormat === "bezier"
        ? value
        : convertRecoveryCurveBundle(value, options.curveFormat);
    }
    if (!extracted.success && extracted.value === null)
      return interruptedRecovery(operator, { ...extracted, value: null });
    const value: IAutoMovieRecoveryMeshSections = extracted.value!;
    const findings: IAutoMovieRecoveryError[] = recoverySectionFindings(value.reports, "sections");
    findings.push(...(extracted.warnings ?? []));
    if (!extracted.success) findings.push(...extracted.errors);
    else if (pollRecoveryCancellation(cancellation))
      findings.push(...recoveryCancellation("mesh-publication").errors);
    const partial: boolean =
      value.coverage?.complete === false ||
      value.topologyGaps.length > 0 ||
      value.unconsumedEvents.length > 0 ||
      value.reports.some(
        (report: IAutoMovieRecoveryMeshSections["reports"][number]): boolean =>
          report.open.length > 0 ||
          report.isolatedContactsMm.length > 0 ||
          report.diagnostics.length > 0,
      );
    return completeRecovery(
      operator,
      partial ? "partial" : "complete",
      coefficients(value),
      value.diagnostics,
      findings,
    );
  } catch (failure: unknown) {
    return terminateRecovery(
      operator,
      "failed",
      [
        failure instanceof Error ? failure.message : String(failure),
      ],
    );
  }
}
