import type {
  IAutoMovieRecoveryChartBoundaryNetwork,
  IAutoMovieRecoveryChartSurface,
} from "..";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRecoveryError } from "../errors/IAutoMovieRecoveryError";

/**
 * A selected chart batch shares one boundary-network pass before fitting.
 * Independent fallback networks can preserve fitted siblings when the shared
 * network fails. Read each receipt's type and continuity qualification.
 */
export namespace IAutoMovieRecoveryChartBatch {
  /** The selected observations, shared boundary owner and fit policy. */
  export interface IInput {
    /** Source charts with millimetre positions and declared boundary ancestry. */
    charts: IAutoMovieRecoveryChartBoundaryNetwork.IInput["charts"];

    /** Shared boundary registry used during this observation pass. */
    owner: IAutoMovieRecoveryChartBoundaryNetwork.IInput["owner"];

    /** Fit policy applied to each chart after boundary registration. */
    fit: IFitPolicy;
  }

  /** Discrepancy and work limits shared by the chart fits. */
  export interface IFitPolicy {
    /**
     * Positive finite positional discrepancy, in millimetres.
     *
     * @exclusiveMinimum 0
     */
    toleranceMm: number;

    /**
     * Positive integer limit on fitted boundary spans.
     *
     * @exclusiveMinimum 0
     */
    maxSpans: number;

    /** Turning-angle threshold for preserving a corner, in degrees. */
    cornerDegrees: number;

    /**
     * Positive integer limit on chart patches.
     *
     * @exclusiveMinimum 0
     */
    maxPatches: number;

    /**
     * Positive integer limit on numerical iterations.
     *
     * @exclusiveMinimum 0
     */
    maxIterations: number;

    /** Maximum retained area-quadrature rows per fit. Defaults to 250,000. */
    maxObservationRows?: number;

    /**
     * Maximum residual refinement rounds after the initial fit. Defaults to
     * four.
     */
    maxRefinements?: number;

    /**
     * Nonnegative physical-gradient weight length in millimetres. Defaults to
     * zero.
     *
     * @minimum 0
     */
    physicalGradientLengthMm?: number;
  }

  /** The boundary and fit stage reached by one selected chart. */
  export type IResult = IAutoMovieResult<IValue, IAutoMovieRecoveryError>;

  /** The chart, fit and boundary measurements available for one input chart. */
  export interface IValue {
    /** The stage reached for this chart. */
    type: "fitted" | "chart-fit-refused" | "boundary-network-refused";

    /** Stable chart name supplied by the caller. */
    name: string;

    /** Registered chart, or null if boundary registration produced none. */
    chart: IAutoMovieRecoveryChartBoundaryNetwork.IResult["charts"][number] | null;

    /** Computed fit with its own qualification, or null if fitting produced none. */
    fit: IAutoMovieRecoveryChartSurface.IFitResult | null;

    /** Whether the shared boundary network succeeded for the selected batch. */
    sharedBoundaryQualified: boolean;

    /**
     * Largest measured displacement in the current boundary network, in
     * millimetres, or null if no boundary network was available for this chart.
     */
    networkMaximumPointChangeMm: number | null;

    /** Shared boundary diagnostics observed as the batch is consumed. */
    diagnostics: string[];
  }
}
