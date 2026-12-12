import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieMotionHumanArmPhrase } from "./IAutoMovieMotionHumanArmPhrase";
import type { IAutoMovieMotionHumanBalance } from "./IAutoMovieMotionHumanBalance";
import type { IAutoMovieMotionHumanEffort } from "./IAutoMovieMotionHumanEffort";
import type { IAutoMovieMotionHumanGestureStroke } from "./IAutoMovieMotionHumanGestureStroke";
import type { IAutoMovieMotionHumanHandShape } from "./IAutoMovieMotionHumanHandShape";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanTargetGrid } from "./IAutoMovieMotionHumanTargetGrid";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * Author a communicative movement of the hands, head or trunk. Use `gesture`
 * for a recognizable movement such as a wave or a nod, and `rest` to place a
 * hand and leave it there.
 *
 * The movement reaches its first position at `strokeStart`, finishes its
 * meaningful stroke at `strokeEnd`, holds there if requested, and returns
 * toward rest from `retract`. `prepare` marks the action's start. Cut away
 * before or after the stroke where the next action admits it. Join another
 * gesture from `retract` to make a continuous gesture sequence.
 *
 * The feet keep their plants. On a walk, seat or ride, the gesture moves only
 * its own parts over the underlying action. The hands it moves must be free. A
 * held-prop refusal names the hand to free before using the gesture.
 *
 * The wave's sequencing skill changes the width of the free wrist swing. It
 * keeps the stroke's timing and boundary hand positions. A performer can carry
 * weight and flow preferences across shots through their style, and an explicit
 * action's Effort wins. Request `manner.variation` to draw additional
 * preparation and hand-place scatter from the take seed.
 *
 * The phases follow Kendon (1980) and McNeill's Hand and Mind (1992). The
 * wave's change with skill follows the distal-freezing direction of Vereijken
 * et al. (1992), with a provisional amplitude range.
 */
export namespace IAutoMovieMotionHumanGesture {
  /** The named boundaries every prepared gesture uses. */
  export type Instant =
    | "start"
    | "prepare"
    | "strokeStart"
    | "strokeEnd"
    | "retract"
    | "end";

  /** The gesture's measured clock and the stroke to fit on a selected clock. */
  export interface IPreparedStroke {
    /** The phase lengths suggested by the movement and the authored hold. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /**
     * Fit the stroke and its supports once on the chosen clock.
     *
     * @param phases The chosen clock.
     * @param beneath The parts prepared beneath the stroke on that clock,
     *   such as a stepping base built from the stroke's own spans. The stroke
     *   takes the body from them, as over a carrier, and writes only the
     *   channels it moves; the parts the stroke was prepared over
     *   (`AutoMovieMotionHumanAuthoring.over`) when absent, else the stand
     *   law's body on the entry's feet, with every channel written.
     */
    bind(
      phases: IAutoMovieMotionHumanPhases<Instant>,
      beneath?: readonly IAutoMovieMotionHumanPreparedPart[],
    ): IAutoMovieResult<IBoundStroke, IAutoMovieMotionError, null>;
  }

  /** A gesture's channel writes and the balance window they use. */
  export interface IBoundStroke {
    /** The stroke's channel writes. */
    part: IAutoMovieMotionHumanPreparedPart;

    /** The window the stroke's balance uses; none when absent. */
    balanceWindow?: IAutoMovieMotionHumanBalance.Window;
  }

  /** The `gesture` parameters a preset fixes: `kind`. */
  export type IGestureKindPreset = Pick<
    IAutoMovieMotionHumanGesture.IParams,
    "kind"
  >;

  /** The `gesture` parameters a preset fixes: `kind`, `shape`, `turn`, `aim`. */
  export type IGestureKindShapeTurnAimPreset = Pick<
    IAutoMovieMotionHumanGesture.IParams,
    "kind" | "shape" | "turn" | "aim"
  >;

  /** The `gesture` parameters a preset fixes: `kind`, `shape`, `aim`. */
  export type IGestureKindShapeAimPreset = Pick<
    IAutoMovieMotionHumanGesture.IParams,
    "kind" | "shape" | "aim"
  >;

  /** The `gesture` parameters a preset fixes: `kind`, `shape`. */
  export type IGestureKindShapePreset = Pick<
    IAutoMovieMotionHumanGesture.IParams,
    "kind" | "shape"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `target`, `mirror`,
   * `offset`, `swing`, `count`, `facing`.
   */
  export type IArmPhrasePhraseTargetMirrorOffsetSwingCountFacingPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "target" | "mirror" | "offset" | "swing" | "count" | "facing"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `target`, `mirror`,
   * `offset`, `facing`, `hold`.
   */
  export type IArmPhrasePhraseTargetMirrorOffsetFacingHoldPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "target" | "mirror" | "offset" | "facing" | "hold"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `surface`, `shape`,
   * `hold`.
   */
  export type IArmPhrasePhraseSurfaceShapeHoldPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "surface" | "shape" | "hold"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `surface`, `shape`,
   * `swing`, `count`.
   */
  export type IArmPhrasePhraseSurfaceShapeSwingCountPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "surface" | "shape" | "swing" | "count"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `surface`, `shape`,
   * `from`.
   */
  export type IArmPhrasePhraseSurfaceShapeFromPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "surface" | "shape" | "from"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `target`, `mirror`,
   * `surface`, `shape`, `hold`.
   */
  export type IArmPhrasePhraseTargetMirrorSurfaceShapeHoldPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "target" | "mirror" | "surface" | "shape" | "hold"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `target`, `surface`,
   * `shape`, `hold`.
   */
  export type IArmPhrasePhraseTargetSurfaceShapeHoldPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "target" | "surface" | "shape" | "hold"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `target`, `surface`,
   * `shape`, `from`.
   */
  export type IArmPhrasePhraseTargetSurfaceShapeFromPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "target" | "surface" | "shape" | "from"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `target`, `surface`,
   * `shape`, `swing`, `count`.
   */
  export type IArmPhrasePhraseTargetSurfaceShapeSwingCountPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "target" | "surface" | "shape" | "swing" | "count"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `hand`, `target`,
   * `offset`, `swing`, `count`, `facing`.
   */
  export type IArmPhrasePhraseHandTargetOffsetSwingCountFacingPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "hand" | "target" | "offset" | "swing" | "count" | "facing"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `hand`, `target`,
   * `offset`, `facing`, `hold`.
   */
  export type IArmPhrasePhraseHandTargetOffsetFacingHoldPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "hand" | "target" | "offset" | "facing" | "hold"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `hand`, `target`,
   * `offset`, `shape`, `facing`, `hold`.
   */
  export type IArmPhrasePhraseHandTargetOffsetShapeFacingHoldPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "hand" | "target" | "offset" | "shape" | "facing" | "hold"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `target`, `mirror`,
   * `offset`, `shape`, `facing`, `hold`.
   */
  export type IArmPhrasePhraseTargetMirrorOffsetShapeFacingHoldPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "target" | "mirror" | "offset" | "shape" | "facing" | "hold"
  >;

  /**
   * The arm phrase parameters a preset fixes: `phrase`, `target`, `surface`,
   * `shape`, `point`, `hold`.
   */
  export type IArmPhrasePhraseTargetSurfaceShapePointHoldPreset = Pick<
    IAutoMovieMotionHumanArmPhrase.IParams,
    "phrase" | "target" | "surface" | "shape" | "point" | "hold"
  >;

  /**
   * Parameters of a gesture: which gesture, which hand, what it points at or
   * touches, how many strokes, the hold, a bow's depth and the movement
   * quality.
   */
  export interface IParams {
    /**
     * A balancing shift (`IAutoMovieMotionHumanBalance`): one closed-form shift
     * of its part, scaled by its weight between its two event-named instants,
     * each field absent taking the law's recommendation. Absent, none: the
     * posture is the law's own kinematic one with no balance shift or
     * centre-of-mass reading.
     */
    balance?: IAutoMovieMotionHumanBalance;

    /** The gesture. */
    kind: IAutoMovieMotionHumanGestureStroke.Kind;

    /** The hand of a one-hand gesture; `right` when absent. */
    hand?: AutoMovieHumanSide;

    /** What to point at; required by `point`. */
    target?: IAutoMovieMotionTarget;

    /** The face region a `touchFace` reaches; `forehead` when absent. */
    region?: IAutoMovieMotionHumanGestureStroke.FaceRegion;

    /**
     * Stroke repetitions (waves, nods, claps), rounded to a whole number. Give
     * a value that rounds to at least 1. The gesture's own count when absent
     * (three for a wave, two for a nod, four for a clap). Required by
     * `fistPump`, which has no measured count of its own.
     */
    count?: number;

    /**
     * Where a `fistPump` holds its fist and how far each pump drops it.
     * Required by `fistPump` and read by no other kind: no measured fist pump
     * fixes its place or size, so the scene states them.
     */
    pump?: IParamsPump;

    /**
     * Post-stroke hold in seconds, at least 0. It begins at `strokeEnd` and
     * ends at `retract`. At the default of 0 the hand retracts at once.
     *
     * @minimum 0
     */
    hold?: number;

    /**
     * A bow's forward pitch in degrees, greater than 0 and at most 82.2
     * (Kawabata et al. 2009). Set it inside that range to resolve a `depth`
     * refusal. For `bow` only, with a default of 30 degrees.
     *
     * @maximum 82.2
     * @exclusiveMinimum 0
     */
    depth?: number;

    /**
     * Laban Effort. `time` scales the moving phases by `1 - 0.3 time`, subject
     * to the arm's travel limit. `weight` and `flow` set the gesture's size,
     * and `flow` also sets elbow width. Each factor is in [-1, 1], with 0
     * neutral. Omitted factors use the performer's applicable style or 0.
     */
    effort?: IAutoMovieMotionHumanEffort.IEffort;

    /**
     * Degrees the moving hands are turned in the plane of their own palms from
     * the gesture's attitude, the thumb's side rising for a positive turn
     * (provisional sign, held by `test_human_motion_emblem_thumbs`): a quarter
     * turn stands a held-out fist's thumb up, the opposite one points it down.
     * No turn when absent.
     */
    turn?: number;

    /**
     * A hand shape with a meaning of its own, taken by the moving hands in
     * place of the gesture's working shape: a thumbs up, an OK ring, a V, a
     * count; the gesture's own shape when absent.
     */
    shape?: IAutoMovieMotionHumanHandShape.Emblem;

    /**
     * A digit of `shape` aimed straight at the world's up or down: the moving
     * hands turn by the least rotation from the gesture's attitude, after
     * `turn`, that points the digit's own direction
     * there, since a straight digit does not lie along the hand's axes (a
     * thumbs up's thumb stands about 35 degrees off the knuckle line). Requires
     * `shape`; no aim when absent.
     */
    aim?: IParamsAim;

    /**
     * How much repeats of the gesture differ: `variation` in [0, 1] scales the
     * spread of the preparation's length and of where a `wave` or a `stopPalm`
     * holds the hand within its named place, and `consistency` replaces the
     * performer's skill for those spreads. These draws are disabled when
     * `variation` is omitted or 0. The gesture's movement quality comes from
     * `effort` and the performer's sequencing skill.
     */
    manner?: Pick<IAutoMovieMotionManner, "variation" | "consistency">;
  }

  /** The fist pump of {@link IParams}. */
  export interface IParamsPump {
    /**
     * The fist's held place in the performer's own frame, which each pump
     * rises back to.
     */
    place: IAutoMovieMotionHumanTargetGrid.Place;

    /**
     * How far the fist drops below `place` on each pump, in arm lengths
     * (upper arm plus forearm), above 0. The Effort extent scales it.
     *
     * @exclusiveMinimum 0
     */
    drop: number;
  }

  /** The aim object of {@link IParams}. */
  export interface IParamsAim {
    /** Digit extended for the directed hand gesture. */
    digit: "thumb" | "forefinger";
    /** Whether that digit points upward or downward. */
    toward: "up" | "down";
  }
}
