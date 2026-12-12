import type { IAutoMovieResult } from "@automovie/interface";

import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

import { wingPrepare } from "../internal/motion-wing/wingPrepare";

/**
 * A mirrored pair of wing poses by local seconds.
 *
 * Compose the poses with a separately authored body flight and attitude.
 */
export namespace AutoMovieEngineMotionWing {
  /** A flyer and how it flies. */
  export interface IProps {
    /**
     * The body's mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * Tip to tip, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    span: number;

    /**
     * Both wings' area, square metres, positive.
     *
     * @exclusiveMinimum 0
     */
    area: number;

    /** How it flies. */
    mode: "flap" | "glide" | "hover" | "flapBound" | "flapGlide" | "soar";

    /** Active beats per second, positive. Defaults to Pennycuick's cruising-bird estimate. */
    frequency?: number;

    /**
     * Peak-to-peak stroke angle in degrees, in (0, 180].
     *
     * @exclusiveMinimum 0
     * @maximum 180
     */
    amplitude: number;

    /**
     * The share of each `flapBound` or `flapGlide` period spent flapping,
     * in (0, 1]. Use 1 for a beat with no pause.
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    duty: number;

    /**
     * Positive gravity in m/s². Defaults to 9.80665.
     *
     * @exclusiveMinimum 0
     */
    gravity?: number;

    /**
     * Positive fluid density in kg/m³. Defaults to 1.225.
     *
     * @exclusiveMinimum 0
     */
    density?: number;
  }

  /** The wings at one second; the left mirrors the right. */
  export interface IState {
    /** The shoulder's elevation, degrees, positive up. */
    elevation: number;

    /** The shoulder's sweep, degrees, positive forward. */
    sweep: number;

    /** The chord's pitch, degrees, positive leading edge up. */
    pitch: number;

    /** How folded the wing is, 0 spread to 1 against the body. */
    fold: number;

    /** The body's heave from its mean height, metres. */
    heave: number;
  }

  /** A prepared wing. */
  export interface IPrepared {
    /** Beats per second during the active stroke, or 0 for `glide` and `soar`. */
    frequency: number;

    /** Seconds for one beat and its pause, or Infinity for `glide` and `soar`. */
    period: number;

    /** Reads local seconds, holding the pose at `t = 0` for `t < 0`. */
    at: (t: number) => IState;

    /** Completed and fractional beats since zero, held during pauses and zero for `t <= 0`. */
    turns: (t: number) => number;
  }

  /** Why a wing is refused. */
  export type RefusalKind =
    | "size"
    | "frequency"
    | "amplitude"
    | "duty"
    | "mode";

  /**
   * Prepares a harmonic stroke or a held spread-wing pose.
   *
   * `flap`, `flapGlide` and `flapBound` stroke in elevation. `hover` strokes
   * horizontally in sweep. Each stroke starts at the positive extreme.
   * An intermittent period is one full beat followed by a hold at that
   * extreme. `flapGlide` holds the wings spread. `flapBound` spreads on the
   * downstroke, folds on the upstroke and holds the tucked pose.
   *
   * The stroke uses the harmonic limit of Nabawy and Crowther 2014
   * (PMC3973364, eq. 2.1). The spread and tucked pauses follow the postures
   * described by Tobalske 2007 (doi:10.1242/jeb.000273). The normalized fold
   * interpolates harmonically from fully tucked at the positive reversal to
   * fully spread at the negative reversal.
   *
   * `glide` and `soar` both hold the neutral spread pose with zero beats.
   * Pitch and heave are zero in every mode. Author the body's course and
   * attitude separately, including any height gain during soaring.
   *
   * @param props Positive mass, span and area are required in every mode.
   *   Set amplitude for an active stroke and duty for an intermittent stroke.
   *   To estimate an active rate with Pennycuick 1990
   *   (doi:10.1242/jeb.150.1.171), omit frequency and use positive gravity
   *   and density.
   * @returns The wing pose and beat readers, or a refusal naming the invalid
   *   size, amplitude, duty or frequency input.
   */
  export function prepare(
    props: IProps,
  ): IAutoMovieResult<IPrepared, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(wingPrepare(props));
  }
}
