import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanBase } from "./IAutoMovieMotionHumanBase";
import type { IAutoMovieMotionHumanExerciseKey } from "./IAutoMovieMotionHumanExerciseKey";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * A handstand kicked up from standing, held and stepped down.
 *
 * The hands are placed on the floor a shoulder width apart, as far ahead of the
 * feet as the standing legs let the hips go with the trunk pitched 120 degrees
 * over the hands (provisional). Over the first half of the entry the body folds
 * forward and the hands come down under the shoulders, which stand the arms'
 * reach above the wrists; over the second the trunk swings about the shoulders,
 * which stay where they are, and the legs follow straight until the body stands
 * inverted with the hips over the shoulders and the shoulders over the hands.
 * The palms lie flat, and a loaded wrist extends to about 80 degrees, short of
 * the 90 a vertical forearm needs (McLaren et al. 2015 report about 85 for
 * trained gymnasts at impact), so the arms lean over the fingers as far as the
 * wrist requires and the chest tips with them, the centre of mass kept over
 * the palms. The exit is the entry reversed: over its first half the legs
 * swing back down about the shoulders while the hands still bear, until the
 * feet stand where the fold stands them, and over its second the trunk unfolds
 * over the feet. The entry and the exit take 1.5 s each (provisional) and the
 * hold is the author's. Balance in the hold is by the wrists first (Kerwin and
 * Trewartha 2001); no sway is drafted yet.
 *
 * Events: `handsDown` at the entry's middle, `inverted` (`ready`), `relax` as
 * the hold ends, `release` at the exit's middle, when the feet bear again and
 * the hands are about to leave the floor, and `standing` as the body stands.
 *
 * The travelling forms and bar swing take their own contact and timing inputs.
 */
export namespace IAutoMovieMotionHumanGymnastics {
  /** Parameters. */
  export interface IParams {
    /**
     * Seconds held inverted, at least 0: the author's, since no source times a held handstand.
     *
     * @minimum 0
     */
    hold: number;

    /** How it is performed. */
    manner?: IAutoMovieMotionManner;
  }

  /** A cartwheel, round-off, front handspring or vault with authored contacts. */
  export type Tumble = ICartwheel | IRoundOff | IHandspring | IHandspringVault;

  /** A sideways inversion with successive palm and foot contacts. */
  export interface ICartwheel extends IContactCourse {
    /** The travelling skill. */
    kind: "cartwheel";

    /** The first hand to bear and the last foot to land. */
    lead: AutoMovieHumanSide;

    /** The leading hand releases while the second hand still bears. */
    firstHandUp: IBeat;

    /** The trailing foot lands while the second hand leaves. */
    firstFootDown: IBeat;
  }

  /** A turning inversion with a joined two-foot landing facing the entry. */
  export interface IRoundOff extends IContactCourse {
    /** The travelling skill. */
    kind: "roundOff";

    /** The first hand to bear. */
    lead: AutoMovieHumanSide;

    /** Both palms leave together and the body takes flight. */
    release: IBeat;
  }

  /** A forward inversion that springs from both palms to both feet. */
  export interface IHandspring extends IContactCourse {
    /** The travelling skill. */
    kind: "frontHandspring";

    /** The last foot bearing in the lunge onto the palms. */
    lead: AutoMovieHumanSide;

    /** Both palms leave together and the body takes flight. */
    release: IBeat;
  }

  /** A two-flight handspring through the named box and landing mat surfaces. */
  export interface IHandspringVault extends IContactCourse {
    /** The travelling skill. */
    kind: "handspringVault";

    /** Both palms leave the vault top together. */
    release: IBeat;
  }

  /** The individual contact frames and posture keys common to travelling skills. */
  export interface IContactCourse {
    /** The palm contact frames. +Y points out of the bearing surface. */
    hands: Readonly<Record<AutoMovieHumanSide, IAutoMovieMotionFrameTarget>>;

    /** The landing sole contact frames. +Y points out of the bearing surface. */
    feet: Readonly<Record<AutoMovieHumanSide, IAutoMovieMotionFrameTarget>>;

    /** The free foot leaves, or both feet leave together in a vault. */
    kick: IBeat;

    /** The body reaches the first palm or the paired palms. */
    handsDown: IBeat;

    /** The inverted posture on both palms. */
    inverted: IBeat;

    /** Both feet now bear. */
    feetDown: IBeat;

    /** The final recovered posture. */
    relax: IBeat;
  }

  /** The pose reached after one author-timed interval. */
  export interface IBeat {
    /**
     * Positive seconds from the preceding cue or the start.
     *
     * @exclusiveMinimum 0
     */
    seconds: number;

    /** The athlete's body and joint angles, in the entered heading. */
    posture: IAutoMovieMotionHumanExerciseKey.IKey;
  }

  /** A controlled draw followed by measured swings on the entered bar. */
  export interface IBarSwing extends Pick<IAutoMovieMotionHumanBase.IMeasureSwing, "holds"> {
    /**
     * Degrees from hanging to a turning point, strictly between 0 and 180.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 180
     */
    amplitude: number;

    /**
     * Complete swings there and back, a positive whole number.
     *
     * @exclusiveMinimum 0
     * @multipleOf 1
     */
    count: number;

    /** Seconds in which the gymnast draws to the first turning point. */
    draw: number;

    /** The side of the first turning point from the entered heading. */
    toward: "forward" | "backward";
  }
}
