import type {
  AutoMovieVector3Tuple,
  IAutoMovieCurveLengthQuadrature64,
  IAutoMovieError,
  IAutoMovieMeasureCurveLength64,
  IAutoMovieResult,
} from "@automovie/interface";

import { GAUSS_LEGENDRE_8_NODES } from "../../numeric-integration/GAUSS_LEGENDRE_8_NODES";
import { GAUSS_LEGENDRE_8_WEIGHTS } from "../../numeric-integration/GAUSS_LEGENDRE_8_WEIGHTS";

export function measure(
  pieces: IAutoMovieMeasureCurveLength64.IPieces,
  subdivisions: number,
  endpoints: boolean,
): IAutoMovieCurveLengthQuadrature64.IMeasureResult;
export function measure<ErrorT extends IAutoMovieError>(
  pieces: readonly (IAutoMovieMeasureCurveLength64.IPiece | IAutoMovieMeasureCurveLength64.ICheckedPiece<ErrorT>)[],
  subdivisions: number,
  endpoints: boolean,
  checked: true,
): IAutoMovieResult<IAutoMovieCurveLengthQuadrature64.IMeasureResult, ErrorT, null>;
export function measure<ErrorT extends IAutoMovieError>(
  pieces: readonly (IAutoMovieMeasureCurveLength64.IPiece | IAutoMovieMeasureCurveLength64.ICheckedPiece<ErrorT>)[],
  subdivisions: number,
  endpoints: boolean,
  checked?: true,
): IAutoMovieCurveLengthQuadrature64.IMeasureResult | IAutoMovieResult<IAutoMovieCurveLengthQuadrature64.IMeasureResult, ErrorT, null> {
  let overflowedDerivative: boolean = false;
  let underflowingContribution: boolean = false;
  let overflowedContribution: boolean = false;
  let collapsedNode: boolean = false;
  const warnings: ErrorT[] = [];
  if (endpoints)
    for (const piece of pieces) {
      const beginning = speed(piece.derivative, piece.domain.start);
      if (typeof beginning !== "number") return beginning;
      const ending = speed(piece.derivative, piece.domain.end);
      if (typeof ending !== "number") return ending;
    }
  const coarseMm = integral(subdivisions);
  if (typeof coarseMm !== "number") return coarseMm;
  const fineMm = integral(2 * subdivisions);
  if (typeof fineMm !== "number") return fineMm;
  const value: IAutoMovieCurveLengthQuadrature64.IMeasureResult = {
    coarseMm,
    fineMm,
    overflowedDerivative,
    underflowingContribution,
    overflowedContribution,
    collapsedNode,
  };
  return checked !== true
    ? value
    : warnings.length === 0
      ? { success: true, value }
      : { success: true, value, warnings };

  /**
   * Observe each original norm without applying either public owner's failure
   * policy.
   */
  function speed(
    read: IAutoMovieMeasureCurveLength64.IPiece["derivative"] | IAutoMovieMeasureCurveLength64.ICheckedPiece<ErrorT>["derivative"],
    parameter: number,
  ): number | IAutoMovieResult.IFailure<null, ErrorT> {
    const sampled = read(parameter);
    if ("success" in sampled) {
      if (!sampled.success)
        return warnings.length === 0
          ? sampled
          : { ...sampled, warnings: [...warnings, ...(sampled.warnings ?? [])] };
      if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    }
    const derivative: Readonly<AutoMovieVector3Tuple> =
      "success" in sampled ? sampled.value : sampled;
    const value: number = Math.hypot(
      derivative[0],
      derivative[1],
      derivative[2],
    );
    // A finite XYZ derivative can overflow its speed.
    overflowedDerivative ||= !Number.isFinite(value);
    return value;
  }

  /**
   * Keep local [0,1] cubic arithmetic and accumulation unchanged, including
   * underflow observations.
   */
  function integral(count: number): number | IAutoMovieResult.IFailure<null, ErrorT> {
    let length: number = 0;
    for (const piece of pieces) {
      const {
        start: a,
        end: b,
      }: IAutoMovieMeasureCurveLength64.IPieces[number]["domain"] =
        piece.domain;
      const width: number = b - a;
      for (let interval: number = 0; interval < count; ++interval) {
        const low: number = a + width * (interval / count);
        const high: number = a + width * ((interval + 1) / count);
        for (let i: number = 0; i < GAUSS_LEGENDRE_8_NODES.length; ++i) {
          const unit: number =
            (interval + (GAUSS_LEGENDRE_8_NODES[i]! + 1) / 2) / count;
          const parameter: number = a + width * unit;
          collapsedNode ||= parameter <= low || parameter >= high;

          // Arithmetic collapse must not send a strict source callback
          // outside its closed chart; it is reported as a collapsed node.
          if (parameter < a || parameter > b) {
            collapsedNode = true;
            continue;
          }
          const value = speed(piece.derivative, parameter);
          if (typeof value !== "number") return value;
          const contribution: number =
            (GAUSS_LEGENDRE_8_WEIGHTS[i]! * value * width) / (2 * count);
          underflowingContribution ||= value > 0 && contribution === 0;
          // Detects overflow of this code's own weighted product, not an
          // invalid input.
          overflowedContribution ||= contribution === Infinity;
          length += contribution;
        }
      }
    }
    return length;
  }
}
