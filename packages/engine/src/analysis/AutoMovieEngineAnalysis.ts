import {
  IAutoMovieAnalysisMetric,
  IAutoMovieAnalysisReport,
  IAutoMovieAnalysisRun,
  IAutoMovieAnalysisTarget,
  IAutoMovieEnvironmentInstant,
  IAutoMovieHalfSpacePlane,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  type AutoMovieAnalysisComparison,
  type IAutoMovieAnalysisMetricInput,
  type IAutoMovieAnalysisSolid,
  type IAutoMovieAnalyzeAcoustics,
  type IAutoMovieAnalyzeDaylight,
  type IAutoMovieAnalyzeEnvelope,
  type IAutoMovieAnalyzeSpaceAir,
  type IAutoMovieDaylightRequest,
  type IAutoMovieEnvelopeRequest,
  type IAutoMovieResolveDaylightRequest,
  type IAutoMovieSealAnalysisRun,
  type IAutoMovieSkyIlluminance,
  type IAutoMovieSummarizeAnalysis,
  type IAutoMovieValidateAnalysisRun,
  type IAutoMovieViolationAppendRangeTextSink,
  type IAutoMovieViolationAppendSink,
  type IAutoMovieWarnAnalysisTargetKeys,
} from "@automovie/interface";

import { analysisMetric as analysisMetricInternal } from "../internal/analysis-run/analysisMetric";
import { analysisRunDigest as analysisRunDigestInternal } from "../internal/analysis-run/analysisRunDigest";
import { analysisSettingsTargets as analysisSettingsTargetsInternal } from "../internal/analysis-run/analysisSettingsTargets";
import { analysisTargetMet as analysisTargetMetInternal } from "../internal/analysis-run/analysisTargetMet";
import { assertAnalysisSolids as assertAnalysisSolidsInternal } from "../internal/analysis-run/assertAnalysisSolids";
import { assertAnalysisTargets as assertAnalysisTargetsInternal } from "../internal/analysis-run/assertAnalysisTargets";
import { sealAnalysisRun as sealAnalysisRunInternal } from "../internal/analysis-run/sealAnalysisRun";
import { summarizeAnalysis as summarizeAnalysisInternal } from "../internal/analysis-run/summarizeAnalysis";
import { validateAnalysisRun as validateAnalysisRunInternal } from "../internal/analysis-run/validateAnalysisRun";
import { validateAnalysisRunContents as validateAnalysisRunContentsInternal } from "../internal/analysis-run/validateAnalysisRunContents";
import { validateSolidPlanes as validateSolidPlanesInternal } from "../internal/analysis-run/validateSolidPlanes";
import { warnAnalysisTargetKeys as warnAnalysisTargetKeysInternal } from "../internal/analysis-run/warnAnalysisTargetKeys";
import { analyzeDaylight as analyzeDaylightInternal } from "../internal/daylight-analysis/analyzeDaylight";
import { resolveDaylightRequest as resolveDaylightRequestInternal } from "../internal/daylight-analysis/resolveDaylightRequest";
import { skyIlluminance as skyIlluminanceInternal } from "../internal/daylight-analysis/skyIlluminance";
import { analyzeEnvelope as analyzeEnvelopeInternal } from "../internal/envelope-analysis/analyzeEnvelope";
import { resolveEnvelopeRequest as resolveEnvelopeRequestInternal } from "../internal/envelope-analysis/resolveEnvelopeRequest";
import { analyzeRoomAcoustics as analyzeRoomAcousticsInternal } from "../internal/room-acoustics/analyzeRoomAcoustics";
import { analyzeSpaceAir as analyzeSpaceAirInternal } from "../internal/space-air-analysis/analyzeSpaceAir";

/**
 * Deterministic analyses for declared acoustic, daylight, envelope and air
 * studies.
 */
export namespace AutoMovieEngineAnalysis {
  /**
   * Build a finite measured metric or record a measurement gap.
   *
   * Null requires a reason and remedy and defaults to not-run. A measured value
   * requires a number and an absent gap. Pass admitted targets. The first
   * matching key with the same unit determines the verdict. A unit mismatch
   * appends a warning and yields an untargeted metric.
   */
  export function analysisMetric(
    props: IAutoMovieAnalysisMetricInput.IProps,
  ): IAutoMovieAnalysisMetric {
    return analysisMetricInternal(props);
  }

  /**
   * Solve a room's broadband reverberation, receiver levels and partition
   * transmission.
   *
   * The Sabine time is 0.161 times the room volume divided by the sum of
   * surface area times absorption. At each receiver, direct and diffuse energy
   * add before conversion to decibels. Partition transmission uses
   * area-weighted power, so a weaker panel can dominate the result.
   *
   * A room with zero or complete absorption cannot supply a diffuse-field
   * measurement. The level metrics and receiver samples are unavailable when
   * any receiver's energy underflows or overflows. Speech transmission index is
   * unsupported. A run with available levels has one sample per receiver.
   *
   * Malformed requests return field findings. A receiver at most 1e-12 m
   * from a source leaves the level metrics unresolved and retains the
   * independent room and partition measurements.
   */
  export function acoustics(
    props: IAutoMovieAnalyzeAcoustics.IProps,
  ): ReturnType<typeof analyzeRoomAcousticsInternal> {
    return analyzeRoomAcousticsInternal(props);
  }

  /**
   * Measure direct sun, isotropic sky and point luminaires on one workplane.
   *
   * Beam illuminance projects direct normal illuminance onto the plane. Sky
   * illuminance scales diffuse horizontal illuminance by the visible fraction
   * of cosine-weighted hemispherical directions. A luminaire contributes
   * intensity times the incident cosine divided by squared distance. Shades can
   * block each path.
   *
   * An unobstructed upward-facing plane sees the full sky. A tilted or shaded
   * plane uses the requested sampling count. Ground reflection is unsupported.
   * An unsupported sky model yields an unsupported run, and a study with
   * neither a named instant nor a fitting yields a not-run result.
   *
   * A dark minimum leaves the contrast undefined. A light product or ratio past
   * the binary64 range reads as an infinity.
   */
  export function daylight(
    props: IAutoMovieAnalyzeDaylight.IProps,
  ): IAutoMovieAnalysisRun {
    return analyzeDaylightInternal(props);
  }

  /**
   * Estimate steady-state heat transfer and surface condensation as two runs
   * with the same settings.
   *
   * Series resistance adds the two films and every layer's thickness divided by
   * conductivity. The indoor-outdoor temperature difference multiplies the sum
   * of assembly area divided by resistance and bridge length times linear
   * transmittance. The surface temperature follows the interior film drop.
   *
   * An interior surface at or below the indoor Magnus dew point is at risk of
   * condensation. At zero humidity the dew point is unavailable. Solar gain and
   * interstitial condensation are unsupported. Without an outdoor design
   * temperature, both runs fail with type `not-run`.
   *
   * Malformed input throws. The Magnus approximation can extrapolate outside
   * its fit. Area-weighted means and the bridge share survive sums past the
   * binary64 range; any other measurement past it reads as an infinity.
   */
  export function envelope(
    props: IAutoMovieAnalyzeEnvelope.IProps,
  ): IAutoMovieAnalyzeEnvelope.IResult {
    return analyzeEnvelopeInternal(props);
  }

  /**
   * Estimate ventilation and steady-state carbon dioxide for a well-mixed zone.
   *
   * The air change rate is 3,600 times supply flow divided by room volume.
   * Outdoor flow per person is 1,000 times supply flow divided by occupancy.
   * Steady-state parts per million add outdoor concentration to one million
   * times total occupant generation divided by supply flow.
   *
   * Missing supply flow leaves a gap in flow-dependent measurements, and zero
   * occupancy leaves per-person flow undefined. At zero flow, the concentration
   * gap distinguishes ongoing generation from no unique steady state.
   * Stagnation and velocity fields are unsupported. The run has no spatial
   * samples.
   *
   * Malformed input throws. Each rate divides first when its product would pass
   * the binary64 range.
   */
  export function spaceAir(
    props: IAutoMovieAnalyzeSpaceAir.IProps,
  ): IAutoMovieAnalysisRun {
    return analyzeSpaceAirInternal(props);
  }

  /**
   * Validate half-space fields and unique IDs within one list of analysis
   * blockers.
   *
   * Solids are checked in order. A repeated ID or the first plane violation
   * throws with the supplied label and field path. Half-space field admission
   * leaves geometric boundedness and feasibility to the caller.
   */
  export function assertAnalysisSolids(
    solids: readonly IAutoMovieAnalysisSolid[],
    label: string,
  ): void {
    return assertAnalysisSolidsInternal(solids, label);
  }

  /**
   * Admit a study's declared target list before solving.
   *
   * Each target requires a nonblank key and unit, a value, and at-least or
   * at-most comparison. Keys must be unique. The first offending declaration
   * throws in authored order.
   */
  export function assertAnalysisTargets(
    targets: readonly IAutoMovieAnalysisTarget[],
  ): void {
    return assertAnalysisTargetsInternal(targets);
  }

  /**
   * Compute the automovie.analysis-run.v1 SHA-256 digest of supplied run
   * contents.
   *
   * The input is an already shaped analysis record. Encoding uses fixed-field
   * JSON-array lines: the header, then metrics, samples and warnings in stored
   * order for a solved outcome, or reason and remedy for a refused outcome. An
   * existing digest field is ignored.
   *
   * The result has the `sha256:` prefix followed by lowercase hexadecimal
   * digits. JSON scalar spelling is part of the archive, including a single
   * spelling for signed zero.
   */
  export function analysisRunDigest(
    run: Omit<IAutoMovieAnalysisRun, "digest">,
  ): IAutoMovieAnalysisRun["digest"] {
    return analysisRunDigestInternal(run);
  }

  /**
   * Project admitted targets into the analyzer's settings record.
   *
   * Return new records containing key, unit, value and comparison in that field
   * order. The authored target-list order is preserved.
   */
  export function analysisSettingsTargets(
    targets: readonly IAutoMovieAnalysisTarget[],
  ): IAutoMovieAnalysisTarget[] {
    return analysisSettingsTargetsInternal(targets);
  }

  /**
   * Compare a finite measured value with a finite target in the same unit.
   *
   * At-least means value ≥ target. At-most means value ≤ target. Equality meets
   * either comparison.
   */
  export function analysisTargetMet(
    value: number,
    target: number,
    comparison: AutoMovieAnalysisComparison,
  ): boolean {
    return analysisTargetMetInternal(value, target, comparison);
  }

  /**
   * Validate a daylight request and return its named instant and workplane
   * frame.
   *
   * The frame contains normalized in-plane axes and their normalized
   * right-handed cross product. Axes must have finite components and form a
   * nondegenerate plane. Workplane sizes must be positive, grid and diffuse
   * counts must be positive safe integers, and the grid must fit a run's sample
   * bound.
   *
   * The named instant is the context's own record, or null when the request
   * leaves it unset. Duplicate light IDs, negative intensities, malformed
   * shades and invalid targets throw alongside invalid context and workplane
   * fields.
   */
  export function resolveDaylightRequest(
    request: IAutoMovieDaylightRequest,
  ): IAutoMovieResolveDaylightRequest.IResult {
    return resolveDaylightRequestInternal(request);
  }

  /**
   * Validate an envelope request and return the selected context instant, or
   * null when none is named.
   *
   * Indoor relative humidity must be in the closed interval from zero to one.
   * Assembly areas, film resistances, layer thicknesses and conductivities, and
   * bridge lengths must be positive. Linear transmittance must be nonnegative.
   *
   * IDs are unique within each list and each bridge must reference a declared
   * assembly. Invalid context, instant, header, assembly, bridge or target
   * fields throw at admission.
   */
  export function resolveEnvelopeRequest(
    request: IAutoMovieEnvelopeRequest,
  ): IAutoMovieEnvironmentInstant | null {
    return resolveEnvelopeRequestInternal(request);
  }

  /**
   * Seal a typed run with its settings digest and content digest.
   *
   * Hash the settings text and admit the run contents before sealing. A refused
   * run throws with its ID and first field finding. The returned run borrows
   * solver and outcome records, so editing a covered field can invalidate its
   * seal.
   */
  export function sealAnalysisRun(
    props: IAutoMovieSealAnalysisRun.IProps,
  ): IAutoMovieAnalysisRun {
    return sealAnalysisRunInternal(props);
  }

  /**
   * Roll up sealed analysis runs for one design revision.
   *
   * Supply a nonblank revision and at least one required domain. An invalid or
   * repeated run throws. Stale, unavailable or unmeasured results become gaps,
   * as do missing required domains. A missed target takes precedence over gaps,
   * and gaps yield incomplete when there are no misses.
   *
   * The gap maximum defaults to 16 and must be a positive safe integer. The
   * report lists gaps in run and metric order before missing domains in
   * domain-table order, counts omitted gaps and seals the listed report.
   */
  export function summarizeAnalysis(
    props: IAutoMovieSummarizeAnalysis.IProps,
  ): IAutoMovieAnalysisReport {
    return summarizeAnalysisInternal(props);
  }

  /**
   * Check a typed analysis run, its content seal and an optional revision.
   *
   * Findings are rooted at $input. The operation checks run contents, then the
   * lowercase SHA-256 digest and its match, then the optional revision. A
   * revision mismatch reports the record as stale.
   */
  export function validateAnalysisRun(
    props: IAutoMovieValidateAnalysisRun.IProps,
  ): IAutoMovieConstraintValidation {
    return validateAnalysisRunInternal(props);
  }

  /**
   * Append semantic findings for the contents of a typed analysis run.
   *
   * The caller owns the collector and checks the run seal separately. The
   * header, settings and outcome are checked in field order. Measured values,
   * judged targets, sample positions and sample values must be finite. A null
   * metric value requires a gap and carries no target.
   *
   * A solved run requires a metric and at most 4,096 samples. Each sample names
   * a measured metric from the same run. Use the enclosing schema gate to admit
   * the nested record shape first.
   */
  export function validateAnalysisRunContents(
    run: Omit<IAutoMovieAnalysisRun, "digest">,
    out: IAutoMovieViolationAppendRangeTextSink,
  ): void {
    return validateAnalysisRunContentsInternal(run, out);
  }

  /**
   * Append field violations for the planes of one convex blocker to the
   * caller's sink.
   *
   * Each plane represents dot(normal, point) at or below offset. The array must
   * contain at least AutoMovieEngineAnalysisMinSolidPlanes slots. Each slot
   * must hold a record with a finite offset and a finite normal length above
   * 1e-12.
   *
   * Findings use the supplied path and label. This field validation leaves
   * geometric feasibility and boundedness to the caller.
   */
  export function validateSolidPlanes(
    planes: readonly IAutoMovieHalfSpacePlane[],
    path: string,
    label: string,
    out: IAutoMovieViolationAppendSink.IDirection,
  ): void {
    return validateSolidPlanesInternal(planes, path, label, out);
  }

  /**
   * Append a target-key-unknown warning for each unmatched target, in declared
   * order.
   *
   * Supply every metric key the study reports, including metrics with no
   * measured value and keys from each run of a multi-run study. A matched gap
   * remains visible in its own metric.
   */
  export function warnAnalysisTargetKeys(
    props: IAutoMovieWarnAnalysisTargetKeys.IProps,
  ): void {
    return warnAnalysisTargetKeysInternal(props);
  }
  /**
   * Prepare an isotropic sky contribution and return a function that measures
   * it at a world point.
   *
   * The function scales diffuse horizontal illuminance by the fraction of all
   * sampled directions that are above the reference ground and remain
   * unobstructed. Every direction counts in the denominator. An unobstructed
   * upward-facing plane sees the full sky, while tilted and shaded planes use a
   * finite estimate.
   *
   * If multiplying a finite illuminance by the visible count overflows, the
   * function multiplies by the visible fraction instead.
   *
   * Direction count and plane normal follow the hemisphere sampler's input
   * domain.
   */
  export function skyIlluminance(
    props: IAutoMovieSkyIlluminance.IProps,
  ): (point: IAutoMovieVector3) => number {
    return skyIlluminanceInternal(props);
  }
}
