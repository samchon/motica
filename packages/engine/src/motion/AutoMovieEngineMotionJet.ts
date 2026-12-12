import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { jetPrepare } from "../internal/motion-jet/jetPrepare";
import type { IAutoMovieEngineMotionPlan } from "./IAutoMovieEngineMotionPlan";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * Swimming by pulsed jets, as a jellyfish's bell or a squid's mantle does.
 *
 * Use it for the body's advance and the bell's closing. For a body that
 * undulates use `AutoMovieEngineMotionChain.wave`, and for a hull
 * `AutoMovieEngineMotionHydrodynamics`.
 *
 * Skill and seed change nothing here.
 */
export namespace AutoMovieEngineMotionJet {
  /** A jetting body. */
  export interface IProps {
    /**
     * The bell's radius at rest, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * The bell's depth, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    depth: number;

    /**
     * Seconds a pulse takes, positive.
     *
     * @exclusiveMinimum 0
     */
    period: number;

    /**
     * The share of a pulse spent contracting, above 0 and under 1.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 1
     */
    contraction: number;

    /**
     * The share of a pulse spent refilling, above 0.
     *
     * @exclusiveMinimum 0
     */
    refill: number;

    /** The share of the bell's radius closed at full contraction, 0 to 1. */
    closing: number;

    /**
     * The jet opening's radius at rest, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    opening: number;

    /**
     * The body's drag factor, per metre, positive.
     *
     * @exclusiveMinimum 0
     */
    drag: number;

    /**
     * The body's mass with the water it carries, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /** The film second the first contraction begins. */
    start: number;

    /**
     * Pulses in the run, at least 1.
     *
     * @minimum 1
     */
    count: number;

    /** Where it starts, world metres. */
    origin: IAutoMovieVector3;

    /** The direction of the initial thrust, any nonzero length. */
    direction: IAutoMovieVector3;

    /** The water's density, kilograms per cubic metre; fresh when absent. */
    density?: number;
  }

  /** A planned swim. */
  export interface IPlan extends IAutoMovieEngineMotionPlan {
    /** Metres advanced by a settled pulse on the initial course. */
    stride: number;

    /** The bell's closing at a film second, 0 open to 1 fully contracted. */
    closing: (t: number) => number;

    /** The cycle's count at a film second, turns. */
    turns: (t: number) => number;
  }

  /** Why a swim is refused. */
  export type RefusalKind = "size" | "shares" | "drag" | "turn";

  /**
   * Plans a run of pulses, each a contraction, a refill and a coast.
   *
   * It claims the body's frame, +Z ahead, and instants `contract<k>`,
   * `refill<k>` and `coast<k>`. The coast is the drag coast of
   * `AutoMovieEngineMotionBallistic.prepareDragCoast`.
   *
   * Begins at the periodic inlet speed. A half-ellipsoid of fixed depth
   * ejects water at constant volume flow through a fixed opening. The jet's
   * momentum flux gives thrust during contraction. Refill draws water
   * laterally, so quadratic drag acts alone until the next contraction.
   * Closing reports normalized radial excursion. A zero stroke stays open.
   *
   * A reversible nozzle can direct thrust opposite the initial course from
   * one later pulse onward. The body keeps its original attitude. Signed
   * quadratic drag opposes its actual velocity, so the reversed thrust
   * first brakes the carried motion and can then propel it the other way.
   *
   * Reduced momentum balance after Xu and Dabiri (2020), equations 2-6,
   * https://doi.org/10.1126/sciadv.aaz3194. Alben, Miller and Peng (2013),
   * JFM 733, section 3 motivates the power stroke. Their wake is unresolved.
   *
   * @param props The bell, pulse timing and world placement.
   * @param reverseAt Zero-based pulse index from 1 through `count - 1`, or
   *   omitted for a fixed nozzle.
   * @returns A prepared swim, or the offending size, share, drag or turn input.
   */
  export function prepare(
    props: IProps,
    reverseAt?: number,
  ): IAutoMovieResult<IPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(jetPrepare(props, reverseAt));
  }
}
