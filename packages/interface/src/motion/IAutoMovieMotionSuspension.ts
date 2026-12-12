import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/**
 * Data and callback contracts of a sprung body's response to its chassis's
 * acceleration: a car body that dives under braking, squats under acceleration
 * and rolls out of a turn, read as a pure function of time.
 *
 * `AutoMovieEngineMotionSuspension.prepare` reads them. Each mode is a damped
 * harmonic oscillator about its quasi-static value, solved exactly under a
 * drive that is linear between knots, as the secondary-motion chains are.
 */
export namespace IAutoMovieMotionSuspension {
  /** A rotational mode of the body on its springs: pitch or roll. */
  export interface IRotation {
    /**
     * The mode's undamped natural frequency, hertz; positive.
     *
     * @exclusiveMinimum 0
     */
    frequency: number;

    /**
     * Its damping ratio; nonnegative.
     *
     * @minimum 0
     */
    damping: number;

    /**
     * The steady angle per standard gravity of acceleration, degrees per g:
     * the vehicle-dynamics pitch or roll gradient. A body of mass `m` with its
     * centre `h` metres above the axis on springs of rate `k` newton metres
     * per radian has `m h g / k` radians per g.
     */
    gradient: number;
  }

  /** The body's vertical mode on its springs. */
  export interface IHeave {
    /**
     * The mode's undamped natural frequency, hertz; positive.
     *
     * @exclusiveMinimum 0
     */
    frequency: number;

    /**
     * Its damping ratio; nonnegative.
     *
     * @minimum 0
     */
    damping: number;
  }

  /** A sprung body to prepare. */
  export interface IProps {
    /**
     * The chassis's acceleration at a film second in its own frame, m/s²,
     * gravity excluded: `x` lateral toward the left, `y` up, `z` forward. A
     * car on a trajectory has `z` the path's tangential acceleration and `x` its
     * speed squared times its signed curvature.
     */
    acceleration: (t: number) => IAutoMovieVector3;

    /** The pitch mode, about the chassis's `+X`. */
    pitch: IRotation;

    /** The roll mode, about the chassis's `+Z`. */
    roll: IRotation;

    /** The heave mode, along the chassis's `+Y`. */
    heave: IHeave;

    /**
     * The first film second the body responds from, settled at the
     * quasi-static value of the acceleration there, as if held before.
     */
    start: number;

    /**
     * The last film second whose acceleration is read; after it the body
     * settles under the acceleration held at `end`.
     */
    end: number;

    /**
     * Film seconds where the acceleration may jump or kink, such as a speed
     * profile's phase changes; each becomes a knot, so a drive linear between
     * them is solved exactly. None when absent.
     */
    breaks?: readonly number[];

    /**
     * The longest spacing between knots, seconds; positive.
     * `AutoMovieEngineMotionSuspension.STEP` when absent.
     */
    step?: number;
  }

  /** The body's offset from its chassis at one film second. */
  export interface ISample {
    /**
     * Pitch, degrees about the chassis's `+X`: positive is nose down, as under
     * braking.
     */
    pitch: number;

    /**
     * Roll, degrees about the chassis's `+Z`: positive leans to the right, as
     * out of a left turn.
     */
    roll: number;

    /** Heave, metres along the chassis's `+Y`; positive is up. */
    heave: number;

    /**
     * The body's placement in the chassis's frame: the heave, and the pitch
     * then the roll about the chassis's axes. Compose it after the chassis's
     * world placement.
     */
    offset: IAutoMovieTransform;
  }

  /** A prepared sprung body. */
  export interface IPrepared {
    /**
     * The body's offset at a film second; the same for repeated and shuffled
     * reads and for any read rate.
     */
    sample: (t: number) => ISample;
  }

  /** The prepared body or the authored conditions outside its oscillator's domain. */
  export type IResult = IAutoMovieResult<IPrepared, IAutoMovieConstraintError, null>;
}
