import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanDrillRegulation } from "./IAutoMovieMotionHumanDrillRegulation";
import type { IAutoMovieMotionHumanProxemics } from "./IAutoMovieMotionHumanProxemics";
import type { IAutoMovieMotionHumanWalkParams } from "./IAutoMovieMotionHumanWalkParams";

/** The parameter types of the Gait methods. */
/**
 * The parameters of the styled gaits: named ways of going somewhere on foot,
 * whose destination the composition gives. The speed model and the walk presets
 * (`stroll`, `hurry`, `trudge`, `swagger`) are on the Gait family
 * (`IAutoMovieMotionHumanGait<Chain>`, above).
 *
 * A styled gait has a speed no pace has. It runs the walk's stepping plan in a
 * gait of its own, as the run does, and counts as a walk wherever actions are
 * told apart by kind:
 *
 * - `march` keeps the drill regulation's cadence and step, 120 steps a minute and
 *   30 inches (0.762 m) in quick time, the same step for every marcher (US Army
 *   TC 3-21.5). The cadence governs: the way is covered in the whole number of
 *   steps nearest it in drill steps, so over a way that is not a whole number
 *   of them the step gives and the cadence stays.
 * - `doubleTime` keeps 180 steps a minute on the same step, which is a jog's
 *   speed, so it is run in the jog's gait with the count kept.
 * - `prowl` is the sneak on deeply bent knees; `sad` and `proud` carry a mood in
 *   speed, arm swing and trunk; `limp` spares one leg, standing on it briefly;
 *   `drunk` is slow, unsteady in time and wanders off its line. All
 *   provisional, each constant saying what was read and what was not.
 * - `sneak` goes slower than the slow walk on shorter steps, with the pelvis
 *   lowered and the arms held close (provisional values; no study of stealthy
 *   gait has been read).
 */
export namespace IAutoMovieMotionHumanGait {
  /**
   * The closed paces of the walk, `slow`, `normal` and `fast`, each a Froude
   * number of the speed model (`walk.FROUDE`). Each pace's speed and steps a
   * minute are on `IAutoMovieMotionHumanWalkParams.pace`.
   */
  export type WalkPace = "slow" | "normal" | "fast";

  /**
   * The closed paces of the run, `jog`, `run` and `sprint`, each a duty factor
   * and a Froude number of the speed model (`run.GAITS`). Each pace's speed and
   * steps a minute are on `IAutoMovieMotionHumanRun.IParams.pace`.
   */
  export type RunPace = "jog" | "run" | "sprint";

  /**
   * A walk preset that fixes the pace, the step-length scale and the arm-swing
   * scale: the stroll, the hurry and the trudge. Spread into `walk`'s
   * parameters with the destination; each value means what the walk's member of
   * the same name does.
   */
  export interface IStridePreset {
    /** The walk's pace. */
    pace: WalkPace;

    /**
     * The step-length scale, in [0.6, 1.3], as
     * `IAutoMovieMotionHumanWalkParams.stride`.
     *
     * @minimum 0.6
     * @maximum 1.3
     */
    stride: number;

    /**
     * The arm-swing scale, in [0, 2], as
     * `IAutoMovieMotionHumanWalkParams.armSwing`.
     *
     * @minimum 0
     * @maximum 2
     */
    armSwing: number;
  }

  /**
   * A walk preset that fixes the pace, the arm-swing scale and the elbows'
   * spread: the swagger. Spread into `walk`'s parameters with the destination;
   * each value means what the walk's member of the same name does.
   */
  export interface ICarriagePreset {
    /** The walk's pace. */
    pace: WalkPace;

    /**
     * The arm-swing scale, in [0, 2], as
     * `IAutoMovieMotionHumanWalkParams.armSwing`.
     *
     * @minimum 0
     * @maximum 2
     */
    armSwing: number;

    /**
     * The elbows held out from the body, degrees in [0, 30], as
     * `IAutoMovieMotionHumanWalkParams.elbows`.
     *
     * @minimum 0
     * @maximum 30
     */
    elbows: number;
  }

  /**
   * The side of a person an approach comes to: `front`, `left`, `right` or
   * `behind`, as `IAutoMovieMotionHumanApproach.IParams.from`.
   */
  export type ApproachSide = "front" | "left" | "right" | "behind";

  /**
   * Whether an approach follows a person where they go: `true` stops at the
   * place they come to rest, `"pace"` also matches their speed on the way, and
   * `false` reads them once where they are when it begins; as
   * `IAutoMovieMotionHumanApproach.IParams.track`, whose result is stated
   * there.
   */
  export type ApproachTrack = boolean | "pace";

  /**
   * An approach preset that fixes the side, the distance and whether the walk
   * tracks the person: the follow and the escort. Spread into `approach`'s
   * parameters with the person; each value means what the approach's member of
   * the same name does.
   */
  export interface ITrackingApproachPreset {
    /** The side of the person the walker comes to. */
    from: ApproachSide;

    /**
     * The distance the walker stops at: a proxemic band of
     * `IAutoMovieMotionHumanProxemics`.
     */
    at: IAutoMovieMotionHumanProxemics.Band;

    /** Whether, and how, the walker keeps up with the person while they move. */
    track: ApproachTrack;
  }

  /**
   * An approach preset that fixes the side and the distance: the confrontation.
   * Spread into `approach`'s parameters with the person; each value means what
   * the approach's member of the same name does.
   */
  export interface IFacingApproachPreset {
    /** The side of the person the walker comes to. */
    from: ApproachSide;

    /**
     * The distance the walker stops at: a proxemic band of
     * `IAutoMovieMotionHumanProxemics`.
     */
    at: IAutoMovieMotionHumanProxemics.Band;
  }

  /**
   * What a styled gait leaves to the composition: the walk's destination,
   * waypoints, arrival heading and elbows.
   */
  export type IParams = Omit<
    IAutoMovieMotionHumanWalkParams,
    "pace" | "stride" | "armSwing"
  >;

  /**
   * What a march leaves to the composition: the walk's, and the regulation and
   * time it marches at.
   */
  export interface IMarch extends IAutoMovieMotionHumanGait.IParams {
    /**
     * The drill regulation; TC 3-21.5's quick time when absent.
     */
    regulation?: IAutoMovieMotionHumanDrillRegulation.Name;

    /**
     * The regulation's time by its own name (`ordinary`, `quick`...); its first
     * time when absent.
     */
    time?: string;
  }

  /** What a limp leaves to the composition: the walk's, and the leg spared. */
  export interface ILimp extends IAutoMovieMotionHumanGait.IParams {
    /** The leg spared; the right when absent. */
    side?: AutoMovieHumanSide;
  }
}
