import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

import { PLANTED_SPRING_STEP } from "../internal/motion-planted-spring/PLANTED_SPRING_STEP";
import { plantedSpringPrepare } from "../internal/motion-planted-spring/plantedSpringPrepare";

/** The finite compression and recoil of a strut pivoting about a fixed point. */
export namespace AutoMovieEngineMotionPlantedSpring {
  /** The step Linthorne used for the flexible-pole model, in seconds. */
  export const STEP: number = PLANTED_SPRING_STEP;

  /** A vector in the vertical plane through the pivot. */
  export interface IPlane {
    /** The horizontal component in the plane. */
    forward: number;

    /** The vertical component, positive upward. */
    up: number;
  }

  /** The point mass and compressive strut at first contact. */
  export interface IProps {
    /** The moving end relative to the pivot, metres. Its length is unloaded. */
    radius: IPlane;
    /** The moving end's incoming velocity, metres per second. */
    velocity: IPlane;
    /** Point mass, kilograms. */
    mass: number;
    /** Compressive load at buckling, newtons. */
    buckling: number;
    /** Stiffness of the moving body's plant absorption, newtons per metre. */
    stiffness: number;
    /** Downward acceleration, metres per second squared. */
    gravity: number;
    /** Minimum angle from upright on the outgoing side before turning back. */
    upright: number;
  }

  /** The moving end's state on the clock starting at first contact. */
  export interface ISample {
    /** Seconds since first contact. */
    time: number;

    /** The moving end relative to the pivot, metres. */
    position: IPlane;

    /** The moving end's velocity, metres per second. */
    velocity: IPlane;

    /** The moving end's acceleration, metres per second squared. */
    acceleration: IPlane;
  }

  /** The prepared compression history through the release key. */
  export interface ISwing {
    /** The unloaded chord length, metres. */
    length: number;
    /** The integration keys, including the substep release. */
    samples: readonly ISample[];
    /** Seconds from first contact to release. */
    end: number;
    /** The state clamped to the prepared contact window. */
    at(t: number): ISample;
  }

  /** Completed recoil or safely sampled compression before the failure. */
  export type Outcome =
    IAutoMovieResult<ISwing, ICompressionError, ISwing | null>;

  /** Why the plant could not produce a complete recoil. */
  export interface ICompressionError extends IAutoMovieConstraintError {
    readonly cause: "parameter" | "pivot" | "separation" | "height" | "reversal" | "recoil";
  }

  /**
   * Prepare Linthorne's flexible-pole model once, from plant through recoil.
   *
   * Equations 1–3 give the plant loss and the compressive force. As in the
   * paper's Results section, each interval uses constant acceleration from
   * its opening state. On the last interval the same trajectory supplies
   * the position and velocity where the chord recovers its unloaded length.
   * https://doi.org/10.1046/j.1460-2687.2000.00058.x
   */
  export function prepare(props: IProps): Outcome {
    return plantedSpringPrepare(props);
  }
}
