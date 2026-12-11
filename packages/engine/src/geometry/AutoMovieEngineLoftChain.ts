import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftChain";
import { readGeometryFailureReason } from "../internal/geometry-result/readGeometryFailureReason";

/**
 * Read a chain from its immutable principal values and explicit
 * interpolation/source data.
 *
 * Ordinary coefficients and lift retain cubic/quintic physical-station Hermite
 * interpolation. Capped coefficientSource rows instead interpolate in their
 * declared common root/angle coordinate and carry derivatives to station.
 * Matching frameSource rows read their actual analytic axis; ordinary/mixed
 * boundaries retain the existing layer-plane interpolation. Explicit native
 * sources own actual polar geometry; compatibility coefficients remain
 * independently readable. Polar phase meaning and principal-layer domain are
 * unchanged. Full cap-span ownership and apex G2 are not certified by this
 * regular chart.
 */
export namespace AutoMovieEngineLoftChain {
  /**
   * Whether an end of a chain closes in a pole.
   *
   * @param chain The chain.
   * @param end The end.
   * @returns Whether its own or its opposite pole stands at that end.
   */
  export function closed(
    chain: IAutoMovieLoftChain,
    end: "bottom" | "top",
  ): boolean {
    return implementation.closed(chain, end);
  }

  /**
   * The station of a chain's end layer, mm.
   *
   * @param chain The chain.
   * @param end The end.
   * @returns The first layer's station at the bottom, the last's at the top.
   */
  export function station(
    chain: IAutoMovieLoftChain,
    end: "bottom" | "top",
  ): number {
    return implementation.station(chain, end);
  }

  /**
   * Section coefficients at height y by the Hermite rule above.
   *
   * Heights outside the chain are refused rather than extrapolated, because a
   * chain's polynomial carries no shape evidence beyond its end layers.
   */
  export function coefficients(
    chain: IAutoMovieLoftChain,
    y: number,
  ): number[] {
    return implementation.coefficients(chain, y);
  }

  /**
   * Station derivative of the section coefficients at s, mm per mm.
   *
   * The derivative of the same Hermite rule; a region calibration that trims a
   * chain uses it to give the new end layer the slope of the original function,
   * so trimming changes no shape.
   */
  export function derivative(chain: IAutoMovieLoftChain, s: number): number[] {
    return implementation.derivative(chain, s);
  }

  /**
   * Indices `[lo, hi]` of the principal interval containing station s.
   *
   * Stations outside the chain are refused. The last interval also owns the top
   * layer itself.
   */
  export function bracket(
    chain: IAutoMovieLoftChain,
    s: number,
  ): [number, number] {
    return implementation.bracket(chain, s);
  }

  /**
   * Out-of-plane lift of every control point at station s, by the same Hermite
   * rule as the coefficients; null for a chain whose layers carry none, which
   * then lies in its section planes.
   */
  export function lift(chain: IAutoMovieLoftChain, s: number): number[] | null {
    return implementation.lift(chain, s);
  }

  /**
   * Frame of an unchanged actual-axis interval or its declared layer
   * interpolation. Different source owners at a continuation boundary use the
   * copied endpoint jets.
   */
  export function frame(
    chain: IAutoMovieLoftChain,
    s: number,
  ): IAutoMovieLoftSectionFrame {
    const frame: ReturnType<typeof implementation.frame> = implementation.frame(chain, s);
    if (!frame.success) throw new Error(readGeometryFailureReason(frame));
    return frame.value;
  }

  /** Read the frame and lifted axis at a station with their source findings. */
  export function placement(
    chain: IAutoMovieLoftChain,
    station: number,
  ): IAutoMovieResult<IAutoMovieLoftChain.IPlacement, IAutoMovieGeometryError, null> {
    return implementation.placement(chain, station);
  }

  /** Central-axis point `[x, y, z]` in mm at station s: the section centroid. */
  export function axis(
    chain: IAutoMovieLoftChain,
    s: number,
  ): [number, number, number] {
    const axis: ReturnType<typeof implementation.axis> = implementation.axis(chain, s);
    if (!axis.success) throw new Error(readGeometryFailureReason(axis));
    return axis.value;
  }

  /**
   * Evaluate a section of the chain's basis and its phase derivative.
   *
   * @param chain Chain whose basis and order the coefficients follow.
   * @param coefficients Section coefficients, as from {@link coefficients}.
   * @param t Phase in radians.
   * @returns `[x, z, dx/dt, dz/dt]` in the section plane, mm.
   */
  export function section(
    chain: IAutoMovieLoftChain,
    coefficients: readonly number[],
    t: number,
  ): [number, number, number, number] {
    return implementation.section(chain, coefficients, t);
  }

  /**
   * Mean `[x, z]` of a section over phase, a point of the central axis.
   *
   * The constant terms of a harmonic section; the control-point mean of a
   * spline section.
   */
  export function center(
    chain: IAutoMovieLoftChain,
    coefficients: readonly number[],
  ): [number, number] {
    return implementation.center(chain, coefficients);
  }

  /**
   * Planar section coordinates of world points in the frame at station s.
   *
   * Used to give inherited ring vertices phases by the chain's own rule.
   */
  export function local(
    chain: IAutoMovieLoftChain,
    s: number,
    points: readonly (readonly [number, number, number])[],
  ): [number, number][] {
    return implementation.local(chain, s, points);
  }

  /**
   * Ring of world points `[x, y, z]` at station s and the given phases.
   *
   * @param chain Chain to evaluate.
   * @param s Station within the chain; world height for horizontal layers.
   * @param phases Correspondence phases in radians.
   */
  export function ring(
    chain: IAutoMovieLoftChain,
    s: number,
    phases: readonly number[],
  ): IAutoMovieResult<AutoMovieVector3Tuple[], IAutoMovieGeometryError, null> {
    return implementation.ring(chain, s, phases);
  }
}
