import type {
  IAutoMovieBicubicAtlasGeometry,
  IAutoMovieReconstructRecovery,
  IAutoMovieRecoveryAnalyticPublication,
  IAutoMovieRecoveryAnalyticRealization,
  IAutoMovieRecoveryAnalyticRealizationInput,
  IAutoMovieRecoveryAnnularChart,
  IAutoMovieRecoveryChartPatchBudgetFailure,
  IAutoMovieRecoveryDomainLedger,
  IAutoMovieRecoveryEventChartInput,
  IAutoMovieRecoveryEventCompilationPolicy,
  IAutoMovieRecoveryEventCurveArc,
  IAutoMovieRecoveryEventDomainCompilation,
  IAutoMovieRecoveryFieldComplex,
  IAutoMovieRecoveryFieldComplexInput,
  IAutoMovieRecoveryFieldComplexPolicy,
  IAutoMovieRecoveryInputHashes,
  IAutoMovieRecoveryNamedDomainsDescription,
  IAutoMovieRecoveryNativeChartCompilation,
  IAutoMovieRecoveryOpenContinuation,
  IAutoMovieRecoveryOptions,
  IAutoMovieRecoveryReconstructedModel,
  IAutoMovieRecoveryReconstruction,
  IAutoMovieRecoveryResult,
  IAutoMovieRecoveryTensorFamiliesInput,
  IAutoMovieRecoveryTensorRealization,
} from "@automovie/interface";

import {
  applyRecoveryAnalyticPublication,
} from "../internal/artifact-reconstruction/applyRecoveryAnalyticPublication";
import {
  describeRecoveryDomains,
} from "../internal/artifact-reconstruction/describeRecoveryDomains";
import {
  describeRecoveryNamedDomains,
} from "../internal/artifact-reconstruction/describeRecoveryNamedDomains";
import {
  reconstructRecovery as reconstructRecoveryImplementation,
} from "../internal/artifact-reconstruction/reconstructRecovery";
import {
  reconstructRecoveryModel,
} from "../internal/artifact-reconstruction/reconstructRecoveryModel";
import {
  assembleRecoveryFieldComplex,
} from "../internal/atlas-compilation/assembleRecoveryFieldComplex";
import { compileRecoveryAtlas } from "../internal/atlas-compilation/compileRecoveryAtlas";
import {
  compileRecoveryEventDomain,
} from "../internal/atlas-compilation/compileRecoveryEventDomain";
import {
  compileRecoveryNativeNamedChart,
} from "../internal/atlas-compilation/compileRecoveryNativeNamedChart";
import {
  prepareRecoveryAnnularCompilation,
} from "../internal/atlas-compilation/prepareRecoveryAnnularCompilation";
import {
  realizeRecoveryAnalyticDomains,
} from "../internal/atlas-compilation/realizeRecoveryAnalyticDomains";
import {
  realizeRecoveryTensorFamilies,
} from "../internal/atlas-compilation/realizeRecoveryTensorFamilies";

/** Compiles coefficient charts and reconstructs saved recovery records. */
export namespace AutoMovieRecoveryReconstruction {
  /**
   * Binds an analytic extension to its original saved artifacts.
   *
   * Supply the verified input hashes. Replacement curves use millimetres. Hash,
   * identity or ownership conflicts throw before publication.
   */
  export function applyAnalyticPublication(
    bundle: IAutoMovieRecoveryTensorFamiliesInput,
    publication: IAutoMovieRecoveryAnalyticPublication,
    hashes: IAutoMovieRecoveryInputHashes,
  ): IAutoMovieRecoveryTensorFamiliesInput {
    return applyRecoveryAnalyticPublication(bundle, publication, hashes);
  }

  /**
   * Assembles named native Coons charts under explicit budgets.
   *
   * A complete cubic owns each boundary and endpoint names retain their saved
   * values. Conflicting incidences remain local diagnostics.
   */
  export function assembleFieldComplex(
    input: IAutoMovieRecoveryFieldComplexInput,
    policy: IAutoMovieRecoveryFieldComplexPolicy,
  ): IAutoMovieRecoveryFieldComplex {
    return assembleRecoveryFieldComplex(input, policy);
  }

  /**
   * Compiles a saved bicubic atlas into recipe and metre geometry.
   *
   * The recipe retains coefficient authority. The generated model contains a
   * mesh if triangles were emitted. Completeness and approximation qualify
   * independently.
   */
  export function compileAtlas(
    geometry: IAutoMovieBicubicAtlasGeometry,
  ): ReturnType<typeof compileRecoveryAtlas> {
    return compileRecoveryAtlas(geometry);
  }

  /**
   * Compiles four oriented millimetre cubic sides into a normalized Coons
   * domain.
   *
   * Corner coefficients must match exactly and native parents must remain
   * unchanged. An incomplete result reports the required patch count.
   */
  export function compileEventDomain(
    input: IAutoMovieRecoveryEventChartInput,
    policy: IAutoMovieRecoveryEventCompilationPolicy,
  ):
    | IAutoMovieRecoveryChartPatchBudgetFailure
    | IAutoMovieRecoveryEventDomainCompilation {
    return compileRecoveryEventDomain(input, policy);
  }

  /**
   * Compiles one named chart while retaining native boundary owners and
   * intervals.
   *
   * The tensor partition is local to this chart, including an incomplete
   * compile.
   */
  export function compileNativeNamedChart(
    input: IAutoMovieRecoveryEventChartInput,
    policy: IAutoMovieRecoveryEventCompilationPolicy,
  ):
    | IAutoMovieRecoveryChartPatchBudgetFailure
    | IAutoMovieRecoveryNativeChartCompilation {
    return compileRecoveryNativeNamedChart(input, policy);
  }

  /**
   * Binds two named millimetre paths to a shared periodic seam.
   *
   * Incompatible paths or endpoint authority throw.
   */
  export function prepareAnnularChart(
    bottom: IAutoMovieRecoveryEventCurveArc,
    top: IAutoMovieRecoveryEventCurveArc,
    id: string,
  ): IAutoMovieRecoveryAnnularChart {
    return prepareRecoveryAnnularCompilation(bottom, top, id);
  }

  /**
   * Realizes named analytic domains from saved curves and continuation.
   *
   * Keeps finite results and records partial-atlas omissions. Invalid or
   * repeated claims preserve the original operator for that domain.
   */
  export function realizeAnalyticDomains(
    bundle: IAutoMovieRecoveryAnalyticRealizationInput,
    graph?: IAutoMovieRecoveryOpenContinuation | undefined,
  ): IAutoMovieRecoveryAnalyticRealization {
    return realizeRecoveryAnalyticDomains(bundle, graph);
  }

  /**
   * Realizes ordinary curve families as Engine tensors.
   *
   * Converts controls and endpoint values together from millimetres to metres.
   * Conflicting ownership remains explicit.
   */
  export function realizeTensorFamilies(
    bundle: IAutoMovieRecoveryTensorFamiliesInput,
  ): IAutoMovieRecoveryTensorRealization {
    return realizeRecoveryTensorFamilies(bundle);
  }

  /**
   * Reconstructs a saved cubic bundle with its declared operator.
   *
   * Hermite conversion uses saved phase widths. Unsupported coverage yields
   * `partial` . Admission, callback and cancellation failures return
   * diagnostics without a model.
   */
  export function reconstructModel(
    input: IAutoMovieReconstructRecovery.IModelInput,
    options: IAutoMovieRecoveryOptions = undefined!,
  ): IAutoMovieRecoveryResult<IAutoMovieRecoveryReconstructedModel> {
    return reconstructRecoveryModel(input, options);
  }

  /**
   * Maps declared domains to actual results in original group order.
   *
   * Contour primitive ranges match unique exact saved scalar brackets.
   * Unobserved or ambiguous ownership stays unknown.
   */
  export function describeDomains(
    input: IAutoMovieRecoveryTensorFamiliesInput,
    result: IAutoMovieRecoveryReconstruction,
  ): IAutoMovieRecoveryDomainLedger {
    return describeRecoveryDomains(input, result);
  }

  /**
   * Matches each named domain to one actual report with the same name.
   *
   * A missing or repeated report leaves admission and generation unknown.
   */
  export function describeNamedDomains(
    input: IAutoMovieRecoveryTensorFamiliesInput,
    result: IAutoMovieRecoveryReconstruction,
  ): IAutoMovieRecoveryNamedDomainsDescription.IResult {
    return describeRecoveryNamedDomains(input, result);
  }
  /**
   * Realizes ordinary tensors and remaining curve-only domains from a saved
   * bundle.
   *
   * Keeps saved inputs immutable and assigns admitted tensors to their tensor
   * owner. Receipts distinguish tolerance deficits from unsupported incidence.
   */
  export function reconstructRecovery(
    bundle: IAutoMovieRecoveryTensorFamiliesInput,
    options: IAutoMovieReconstructRecovery.IOptions = undefined!,
  ): IAutoMovieRecoveryReconstruction {
    return reconstructRecoveryImplementation(bundle, options);
  }
}
