import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionOscillator,
  IAutoMovieResult,
} from "@automovie/interface";

import { oscillatorPeak } from "../internal/motion-oscillator/oscillatorPeak";
import { oscillatorPrepareAdvance } from "../internal/motion-oscillator/oscillatorPrepareAdvance";
import { oscillatorPreparePair } from "../internal/motion-oscillator/oscillatorPreparePair";
import { oscillatorPrepareSupport } from "../internal/motion-oscillator/oscillatorPrepareSupport";
import { oscillatorSettling } from "../internal/motion-oscillator/oscillatorSettling";

/** Free damped response and compressive support about a loaded rest state. */
export namespace AutoMovieEngineMotionOscillator {
  /**
   * Prepare the free response from the supplied initial state.
   *
   * The reader takes nonnegative elapsed seconds. Displacement uses the
   * input coordinate's unit, and its rate uses that unit per second.
   *
   * @throws {Error} If frequency is nonpositive or damping is negative.
   */
  export function prepareAdvance(
    props: Omit<IAutoMovieMotionOscillator.IAdvance, "time">,
  ): (t: number) => IAutoMovieMotionOscillator.IState {
    return oscillatorPrepareAdvance(props);
  }

  /**
   * Prepare the reciprocal response of two masses joined by a linear spring.
   *
   * The shared centre moves at constant velocity. The offset from the first
   * mass to the second follows the free damped oscillator about its rest, with
   * frequency defined for the reduced mass. If that mass is `m`, stiffness is
   * `m * w²` and its damping coefficient is `2 * m * w * damping`. The rest
   * offset is a fixed world vector. The reader takes constant work per sample.
   *
   * The oscillator's energy cannot increase. Its initial energy bounds the
   * offset error for the whole response, including any initial relative speed.
   *
   * @see {@link https://ocw.mit.edu/courses/res-8-009-introduction-to-oscillations-and-waves-summer-2017/mitres_8_009su17_pset_4.pdf#page=2 MIT Introduction to Oscillations and Waves, Problem Set 4, problem 3}
   * @throws {Error} If either mass or frequency is nonpositive or damping is negative.
   */
  export function preparePair(
    props: IAutoMovieMotionOscillator.IPair,
  ): IAutoMovieMotionOscillator.IPairResponse {
    return oscillatorPreparePair(props);
  }

  /** The normal component of an arriving mass over a spring-damper support. */
  export interface ISupport {
    /** The loaded system's undamped frequency, hertz. */
    frequency: number;
    /** Inward normal speed at first contact, metres per second. */
    speed: number;
    /** The sustained inward acceleration, such as gravity, metres per second squared. */
    acceleration: number;
    /** The material's available travel before reaching its core, metres. */
    travel: number;
  }

  /** Compression of the support and its derivative at a single instant. */
  export interface ISupportSample {
    /** Metres inward from the unloaded face. */
    depth: number;
    /** Inward depth rate, metres per second. Negative on unloading. */
    speed: number;
  }

  /** A response that remains compressive and within the material's travel. */
  export interface ISupportResponse {
    /** Greatest depth, including the static limit, metres. */
    peak: number;
    /** Depth under the sustained load at rest, metres. */
    settledDepth: number;
    /** Read at nonnegative elapsed seconds after first contact. */
    at(t: number): ISupportSample;
  }

  /** A response outside the domain of an attached compressive support. */
  export interface ISupportError extends IAutoMovieConstraintError {
    /**
     * `parameter` for a nonpositive frequency, acceleration or travel or a
     * negative speed, `travel` when the peak depth exceeds the travel, and
     * `separation` when the reaction would pull after an overshoot.
     */
    readonly cause: "parameter" | "travel" | "separation";
  }

  /** The admissible support response or its physical constraints. */
  export type ISupportResult =
    IAutoMovieResult<ISupportResponse, ISupportError, null>;

  /**
   * Prepare a single critically damped support mode from an arriving velocity.
   *
   * Shift the free oscillator by the static compression `a / w²` under the
   * sustained load. The support is only valid while its ground reaction can
   * push throughout the motion and while the required depth fits the supplied
   * material. This is a single mode for display. Measured responses of actual
   * gymnastics mats use multiple viscoelastic modes (Mills, Pain and Yeadon,
   * 2006, https://doi.org/10.1123/jab.22.2.103).
   */
  export function prepareSupport(props: ISupport): ISupportResult {
    return oscillatorPrepareSupport(props);
  }

  /**
   * Seconds for the slowest exponential to decay to the supplied share.
   *
   * The modal estimate follows Ogata (Modern Control Engineering, 5th ed.,
   * §5-3). Zero damping gives infinite settling time.
   *
   * @throws {Error} If frequency is nonpositive or damping is negative.
   */
  export function settling(
    props: IAutoMovieMotionOscillator.ISettling,
  ): number {
    return oscillatorSettling(props);
  }

  /**
   * Find the first turning point after release at unit rate from zero displacement.
   *
   * Multiply reach by the actual release rate to recover displacement in the
   * release coordinate's unit.
   *
   * @throws {Error} If frequency is nonpositive or damping is negative.
   */
  export function peak(
    props: IAutoMovieMotionOscillator.ISpring,
  ): IAutoMovieMotionOscillator.IPeak {
    return oscillatorPeak(props);
  }
}
