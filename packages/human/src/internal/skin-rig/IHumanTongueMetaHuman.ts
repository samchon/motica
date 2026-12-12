import type {
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  IAutoMovieHumanTonguePose,
} from "@automovie/interface";

/**
 * MetaHuman's tongue rig as laws a Human's tongue reads: where its joints
 * sit in the tongue, how they weigh its surface and how each tongue control
 * moves them. Only the midline and the person's left are listed; the right
 * mirrors the left across the midsagittal plane.
 *
 * The central pivots use lengths from the tip. The surface helpers use
 * section coordinates, measured along the skinned axis.
 */
export interface IHumanTongueMetaHuman {
  /**
   * The tongue's length from its root to its tip as the tongue law reads it
   * (`HUMAN_MOUTH_PRIOR_TONGUE`), mm: the length a tongue scales the slides
   * by.
   */
  readonly length: number;

  /** The tip's distance from the furthest-back skinned point, mm. */
  readonly axis: number;

  /** The helper joints, each after its parent. */
  readonly joints: readonly IHumanTongueMetaHuman.IJoint[];

  /** The skinned joints' weight laws. */
  readonly weights: readonly IHumanTongueMetaHuman.IWeight[];

  /** Each control's motion of each helper. */
  readonly motions: readonly IHumanTongueMetaHuman.IMotion[];

  /**
   * The tongue controls ARKit's `tongueOut` sets, as signed tongue pose
   * fields.
   */
  readonly tongueOut: Readonly<Partial<Record<keyof IAutoMovieHumanTonguePose, number>>>;
}
export namespace IHumanTongueMetaHuman {
  /** One helper joint at rest. */
  export interface IJoint {
    /** The helper. */
    readonly helper: AutoMovieSkinHelperBone;

    /** The helper or bone it rides. */
    readonly parent: AutoMovieSkinJoint;

    /** The length basis for a chain pivot or a section landmark. */
    readonly basis: "tip" | "section";

    /** Distance back from the tip as a fraction of anatomical length for
     * the chain or measured axis length for a section. */
    readonly station: number;

    /** Lateral share of its origin. */
    readonly lateral: number;

    /** Rise from the tip in anatomical lengths for the chain or vertical
     * share from the underside to the dorsum for a section. */
    readonly vertical: number;

    /** Its rest frame's turn about the head's +Z, degrees, before the head's. */
    readonly pitch: number;
  }

  /**
   * One skinned joint's weight as the product of its mean weights by station
   * and by phase over its mean weight: `station[i]` in the tenth of the
   * stations `[i, i + 1) / 10`, `phase[k]` in the eighth of phases round
   * `k * 45` degrees, the phase `atan2(2 v - 1, l)` of the vertical share `v`
   * and lateral share `l` (0 the right margin, 90 the dorsum, 180 the left
   * margin, 270 the underside).
   */
  export interface IWeight {
    /** The helper or bone the weight goes to. */
    readonly joint: AutoMovieSkinJoint;

    /**
     * Whether the law is a joint's on the person's left, whose mirror weighs
     * the right counterpart of `joint`, or `joint` itself on the midline.
     */
    readonly left: boolean;

    /** Mean weight over the tongue. */
    readonly mean: number;

    /** Mean weight in each tenth of the stations. */
    readonly station: readonly number[];

    /** Mean weight in each eighth of the phases. */
    readonly phase: readonly number[];
  }

  /** One control's motion of one helper at full weight. */
  export interface IMotion {
    /** The tongue pose field the control answers. */
    readonly field: keyof IAutoMovieHumanTonguePose;

    /** The field's sign the control answers. */
    readonly direction: 1 | -1;

    /** The helper it moves. */
    readonly helper: AutoMovieSkinHelperBone;

    /**
     * Flexion, abduction and twist in degrees, and the slide in the parent's
     * frame in mm on MetaHuman's tongue (+X forward, +Y up, +Z the person's
     * right).
     */
    readonly values: readonly [number, number, number, number, number, number];
  }
}
