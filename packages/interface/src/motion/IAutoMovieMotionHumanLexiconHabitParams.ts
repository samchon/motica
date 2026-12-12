import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanGesture } from "./IAutoMovieMotionHumanGesture";
import type { IAutoMovieMotionHumanHandToFace } from "./IAutoMovieMotionHumanHandToFace";
import type { IAutoMovieMotionHumanSeatedHeelBounce } from "./IAutoMovieMotionHumanSeatedHeelBounce";
import type { IAutoMovieMotionHumanTouch } from "./IAutoMovieMotionHumanTouch";
import type { IAutoMovieMotionHumanWalkParams } from "./IAutoMovieMotionHumanWalkParams";

/**
 * Open parameters of the habit lexicon family, keyed by each runtime export
 * name.
 */
export interface IAutoMovieMotionHumanLexiconHabitParams {
  /**
   * A draw on a cigarette: held at the lips for a puff's length, drawn by the
   * seed between 1.6 and 2.1 s (mean puff durations of the Pennsylvania Adult
   * Smoking Study and NCT04844762; a cigarette's dozen puffs, their intervals
   * of 25 to 28 s and the decline of the puff over the cigarette are the
   * composition's), the head level, between fingers that point up and back at
   * the mouth with the palm toward the chin; its end stands 0.15 of a hand off
   * the fingertips' pads (provisional). With `prop`, the held cigarette's
   * `mouth` end meets the lips.
   */
  smoke: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind" | "hold">;

  /**
   * The walk under a screen read while walking (`handToFace({ kind: "read" })`
   * over it): the normal walk slowed by a third (a manner pace of 2/3), the
   * reduction Lamberg and Muratori 2012 report for texting walkers, inside the
   * 20 to 40 per cent band the research states (provisional until the paper's
   * table is read). The composition gives where to.
   */
  readingWalk: Omit<IAutoMovieMotionHumanWalkParams, "pace" | "manner">;

  /**
   * A photograph through a camera's viewfinder, with the camera in hand: the
   * right hand took it up by its `grip` for this use (`pickUp` with
   * `use: { tip: "screen", line: "across", at: { region: "noseBridge" } }`),
   * brings its back to the bridge of the nose as that grasp presents it, and
   * the opposite hand takes its `support` end. The `lens` points at the
   * framing target sampled on entry. The compact camera declares those sites.
   */
  photograph: Omit<
    IAutoMovieMotionHumanHandToFace.IParams,
    "point" | "grasp" | "other" | "kind" | "prop" | "aim"
  > & {
    prop: string;
    target: IAutoMovieMotionFrameTarget;
  };

  /** A look at a held screen, as a phone read at the reading distance. */
  checkPhone: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind">;

  /**
   * A look at a wristwatch: the left wrist raised before the eyes at the
   * reading distance, its back turned to them and
   * the forearm across the body, the head bowed 20 degrees to it (provisional),
   * held a second and a half (provisional).
   */
  checkWatch: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind" | "hand">;

  /** Lipstick or balm drawn across the lips. */
  applyLipstick: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind">;

  /**
   * A shave: the head of a held razor rubbed up the right jaw three times
   * (`touch` with the held prop's working point). The composition names the
   * razor (`prop`) taken up for its use, and its working point (`point`), the
   * head; without a razor the palm's rub is mimed.
   */
  shave: Omit<
    IAutoMovieMotionHumanTouch.IParams,
    "target" | "kind" | "count" | "hold" | "tangent"
  >;

  /** A rub of tired eyes with the fingertips. */
  rubEyes: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind">;

  /** A scratch of the nape. */
  scratchNape: Omit<
    IAutoMovieMotionHumanTouch.IParams,
    "target" | "effector" | "kind"
  >;

  /**
   * Blowing the nose: the hand, as with a tissue, held over the nose with the
   * head bowed by the authored angle as the hand arrives.
   */
  blowNose: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind"> & {
    /**
     * Positive degrees of forward head flexion.
     *
     * @exclusiveMinimum 0
     */
    head: number;
  };

  /** Cream rubbed on the face with both palms, twice up the cheeks. */
  applyCream: Omit<
    IAutoMovieMotionHumanHandToFace.IParams,
    "kind" | "count" | "prop" | "point" | "grasp" | "other"
  >;

  /** Six beats beside the face with a free hand or a held fan. */
  fanSelf:
    | Omit<IAutoMovieMotionHumanGesture.IParams, "kind" | "count">
    | IAutoMovieMotionHumanFanSelfHeld;

  /**
   * Smelling a held thing: brought under the nose and held, the head bowed to
   * it (first pass; values provisional).
   */
  sniff: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind">;

  /** Flicking the hair back: the back of the hand stroked up the temple. */
  flickHair: Omit<
    IAutoMovieMotionHumanTouch.IParams,
    "target" | "effector" | "kind" | "hand"
  >;

  /**
   * A selfie: a held or implied phone at eye level on the performer's heading,
   * with the screen facing the performer at the reading distance.
   */
  selfie: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind">;

  /**
   * A one-handed lighting gesture: a held or implied lighter brought toward
   * the end of an implied cigarette. The occurrence only places the hand and
   * emits a cue.
   */
  lightCigarette: Omit<IAutoMovieMotionHumanHandToFace.IParams, "kind">;

  /**
   * Tapping the ash off a held cigarette: its lit end tapped twice on the place
   * the composition gives, such as an ashtray's surface (`target`); the
   * composition names the cigarette (`prop`).
   */
  ashTap: Omit<IAutoMovieMotionHumanTouch.IParams, "kind" | "count" | "point">;

  /**
   * Stubbing a held cigarette out: its lit end pressed on the place the
   * composition gives and held there (the twist of the stub is not moved yet);
   * the composition names the cigarette (`prop`).
   */
  stubOut: Omit<IAutoMovieMotionHumanTouch.IParams, "kind" | "count" | "point">;

  /** Bounce the heel from a seated posture. */
  seatedHeelBounce: IAutoMovieMotionHumanSeatedHeelBounce;
}

/** Fanning with a prop already in hand, away from the cheek. */
export interface IAutoMovieMotionHumanFanSelfHeld extends Pick<
  IAutoMovieMotionHumanHandToFace.IParams,
  "hand" | "hold" | "manner"
> {
  /** The held fan's subject ID. */
  prop: string;

  /** The working site on the fan. */
  point: string;

  /** Clearance in metres, measured out from the cheek along its normal. */
  distance: number;
}
