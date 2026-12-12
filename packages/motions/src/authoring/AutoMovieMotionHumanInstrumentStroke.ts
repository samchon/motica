import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDance,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTracePolyline,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import {
  prepareHumanBowHair,
} from "../internal/bowed-string-motion/prepareHumanBowHair";
import { prepareHumanBeatFigure } from "../internal/conducting/prepareHumanBeatFigure";
import {
  prepareHumanStickStroke,
} from "../internal/percussion-strokes/prepareHumanStickStroke";

/** Prepares geometry and clocks for metered, bowed and struck instrument strokes. */
export namespace AutoMovieMotionHumanInstrumentStroke {
  /** One beat's tip position in shares of the figure's half size. */
  export interface IIctus {
    /** Offset toward the performer's midline. */
    inward: number;

    /** Offset up from the figure's centre. */
    up: number;
  }

  /** A bar's ordered ictuses and the clock on which they repeat. */
  export interface IBeatFigure {
    /** Subject of a baton with a `tip` site held in one hand at entry. */
    baton: string;

    /** The ictus positions for one bar, in beat order. */
    ictuses: readonly [IIctus, IIctus, ...IIctus[]];

    /** The holding hand, inferred from custody when absent. */
    hand?: AutoMovieHumanSide;

    /**
     * Positive whole number of bars. Defaults to two.
     *
     * @minimum 1
     * @multipleOf 1
     */
    bars?: number;

    /** Beats per minute when unlocked. Defaults to 120. */
    bpm?: number;

    /** Optional cue track in place of tempo. Defaults to regularized mode. */
    lock?: IAutoMovieMotionHumanDance.IParams["lock"];
  }

  /** A phase clock and the corresponding tip course in the root frame. */
  export interface IBeatFigurePlan {
    /** Fixed action clock naming each beat, the first and the last. */
    phases: IAutoMovieMotionHumanPhases<string>;

    /** The single hand found holding the baton. */
    side: AutoMovieHumanSide;

    /** The baton tip's root-local positions in metres. */
    path: IAutoMovieMotionHumanTracePolyline;

    /** Each point's share of the full action clock. */
    ratios: readonly number[];
  }

  /**
   * Lay out a baton tip's metered figure in the performer's frontal plane.
   *
   * Each ictus lies on `beat.1` onward. `strokeStart` and `strokeEnd`
   * name the first and last ictuses. The path starts and ends at the
   * entry tip. At fixed tempo the preparation and recovery each last
   * one beat. A cue track must leave a positive opening, and its last
   * interval times recovery. Figure size and rebound are provisional.
   *
   * @returns The figure or its usable portion with findings for a missing or shared grip, a
   *   missing tip, invalid bars or beats, or a nonpositive opening.
   * @see https://github.com/cuthbertLab/music21/blob/40e95ae567fe8b8e35317447dc74d5cdbb2fb83d/music21/tempo.py#L791-L810 for quarter-note timing.
   */
  export function beatFigure(
    context: IAutoMovieMotionHumanActionContext,
    props: IBeatFigure,
  ): ReturnType<typeof prepareHumanBeatFigure> {
    return prepareHumanBeatFigure(context, props);
  }

  /** A stroke in the string's frame with the length of bow hair measured at entry. */
  export interface IBowHair {
    /** Subject of the entered bow, with `hairFrog` and `hairTip` sites. */
    bow: string;

    /** A bar site whose +X follows the string and +Y faces out. */
    string: IAutoMovieMotionFrameTargetSite & { entity: string };

    /** Local X rotation in degrees, turning the hair's +Z across the string. */
    tilt: number;

    /** Sounding point as a signed share of string length from its centre. */
    sounding: number;

    /** Opening and closing shares of hair length measured from the frog. */
    travel: readonly [from: number, to: number];

    /** Approach and lift clearance along the string's +Y in metres. */
    clearance: number;
  }

  /** Frames and path for approaching and drawing the hair over the string. */
  export interface IBowHairPlan {
    /** Opening frame clear of the string. */
    ready: IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetSite>;

    /** Opening sounding frame. */
    contact: IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetSite>;

    /** Entry-to-ready travel, metres. */
    approach: number;

    /** The frog's start, finish and lift positions in the string's frame. */
    path: IAutoMovieMotionHumanTracePolyline;
  }

  /**
   * Place a straight bow stroke so the hair crosses one sounding point.
   *
   * The frog frame's +Z must point toward the tip. Both contact keys place
   * the corresponding share of hair at the same point on the string. The
   * prepared path slides between those keys before lifting clear along +Y.
   * Compose the returned geometry with a reach and `Trace.along`.
   *
   * @returns The course, or findings for missing sites or nonpositive
   *   lengths, a share outside its material span, or unusable travel or clearance.
   * @see https://doi.org/10.3813/AAA.918314
   */
  export function bowHair(
    context: IAutoMovieMotionHumanActionContext,
    props: IBowHair,
  ): ReturnType<typeof prepareHumanBowHair> {
    return prepareHumanBowHair(context, props);
  }

  /** A stick with an entered grip and a fixed surface to strike. */
  export interface IStickStroke {
    /** The holding hand. */
    hand: AutoMovieHumanSide;

    /** Subject of a held stick with `grip` and `face` sites. */
    stick: string;

    /** Subject of the fixed struck prop. */
    prop: string;

    /** The struck prop's upward-facing surface site. */
    site: string;

    /** The struck prop's input name in refusals. */
    axis: string;

    /** Draw for the raised face's height above the surface, in metres. */
    height: IAutoMovieMotionHumanVariation.IRange;
  }

  /** One raised, contact, rebound and return stroke. */
  export interface IStickStrokePlan {
    /** The stroke's action clock, including the height draw's provenance. */
    phases: IAutoMovieMotionHumanPhases<
      "start" | "raise" | "ready" | "contact1" | "recover" | "end"
    >;

    /** The prepared holding-arm track. Compose it with custody. */
    arm: IAutoMovieMotionHumanPreparedPart;
  }

  /**
   * Prepare a stick to meet a level surface and return to its entry pose.
   *
   * The stick's face reaches the raised frame at `ready`, meets the surface
   * with a material touch at `contact1`, and revisits the raised frame at
   * `recover`. Each paired leg uses the same measured travel for its phase
   * length.
   *
   * @returns The stroke or findings for a missing grip or site, a portable or
   *   nonlevel surface, nonpositive height, or an infeasible arm key. An arm
   *   fitting failure retains the clock for the existing grip.
   * @see https://ae.vicfirth.com/wp-content/uploads/FA-Drumset-Lessons-1-2.pdf
   */
  export function stickStroke(
    context: IAutoMovieMotionHumanActionContext,
    props: IStickStroke,
  ): ReturnType<typeof prepareHumanStickStroke> {
    return prepareHumanStickStroke(context, props);
  }
}
