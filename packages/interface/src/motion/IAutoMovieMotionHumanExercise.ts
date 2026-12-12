import type { IAutoMovieMotionHumanBalance } from "./IAutoMovieMotionHumanBalance";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * A standing bodyweight exercise counted in repetitions: the squat, the forward
 * lunge, the lunge with a twist, the split squat, the step-up, high knees,
 * butt kicks and the jumping jack (ACSM's Guidelines for Exercise Testing and
 * Prescription, 11th ed.).
 *
 * Every repetition has four spans: `eccentricStart` (lowering, or opening),
 * `bottom` (the pause at the bottom), `concentricStart` (rising, or closing)
 * and `top` (the pause on top), numbered from 1, so the counts are exact and
 * the tempo is the declared eccentric, pause and concentric seconds. Each kind
 * has its own pace when `tempo` is absent (provisional): the squat, the lunge
 * and the split squat the common 2-0-1 tempo with 0.3 s on top, the lunge
 * with a twist 2-0.5-1 with 0.3 s on top; the step-up 2 s up and 2 s down
 * with no pause; high knees 0.35 s up and 0.35 s
 * down and butt kicks 0.3 s and 0.3 s, both with no pause; the jumping jack
 * 0.18 s flights, whose arc rises 4 cm, with 0.3 s apart and 0.3 s
 * together. The take's seed and the performer's skill scatter each
 * repetition's seconds.
 *
 * - Squat lowers and moves the hips back over planted feet. The quarter, half
 *   and parallel depths place the thighs 60, 45 and 0 degrees above horizontal.
 *   The shanks lean forward up to 35 degrees and the trunk pitches 15, 25 or 40
 *   degrees. An optional balance correction acts on this path.
 * - Lunge: the hips come down until the lead thigh is level over an upright
 *   shank and travel forward until the trailing thigh hangs under its hip, that
 *   leg's shank level behind it on a foot stood on its toes with the ankle at
 *   its dorsiflexion range; the lead foot steps out to stand a thigh ahead of
 *   the hips there, and steps back.
 * - Lunge twist: the lunge, alternating its lead leg, with the trunk turning
 *   toward the lead leg on the way down (the lumbar spine 30 degrees and the
 *   thoracic 25) and both arms reaching ahead at shoulder height, turning back
 *   on the way up; both feet stand on their balls between repetitions.
 * - Split squat: the lead foot steps once into the lunge's stance before the
 *   first repetition; each repetition lowers to the lunge's bottom and rises
 *   with both feet kept, and the lead foot steps back after the last.
 * - Step-up: one foot moves per stance onto the `on` surface and off it: the
 *   lead foot steps up, the other follows it to stand on the surface, steps
 *   back down, and the lead foot follows; each foot on the surface lies in
 *   from its near edge so the heel bears. The two moves up share the
 *   concentric seconds and the two moves down the eccentric ones.
 * - High knees: one knee rises per repetition, alternating, the ankle under a
 *   thigh raised to the horizontal ahead of the hip, the hips carried over the
 *   standing foot and the opposite arm swung forward. With no pause on top,
 *   the act stands one more concentric span on both feet after the last knee.
 * - Butt kicks: as high knees, with the thigh kept 10 degrees ahead of the
 *   hip, the knee folded to 130 degrees (the running swing's peak, Novacheck
 *   1998) or the performer's own flexion range if less, and the ankle pointed,
 *   so the heel swings up behind toward the buttock.
 * - Jumping jack: the feet jump apart to 1.5 half shoulder widths each side of
 *   the midline (provisional) with the arms raised overhead, and back. Each
 *   jump is a flight on gravity's arc, the feet free while they travel, and
 *   each pause is a bounce on the balls of the feet: the knees give to a dip
 *   that brakes the landing and drive out of it into the next take-off, as
 *   deep as the flights and the pause's seconds demand. The set opens with a
 *   dip from the stand and ends rising out of the last landing.
 *
 * Events: the numbered repetition instants; the split squat's `enter`,
 * `release` and `relax` around them; the step-up's `stepOn`, `top`,
 * `stepOff` and `down`, numbered from 1. A cut at a repetition's `top` into
 * standing or another exercise is legal.
 *
 * Floor exercises (push-ups, planks, sit-ups, bridges) are the exercise mat's
 * templates. Not drafted: the burpee, loaded lifts, machines and skipping rope.
 */
export namespace IAutoMovieMotionHumanExercise {
  /**
   * The three timed spans of one repetition, in seconds. Each duration is
   * validated as nonnegative; manner pace scales all three durations.
   */
  export interface ITempo {
    /** Time lowering into the eccentric position. */
    readonly eccentricDuration: number;

    /** Pause at the bottom position. */
    readonly bottomPauseDuration: number;

    /** Time rising from the eccentric position. */
    readonly concentricDuration: number;
  }

  /** Parameters. */
  export interface IParams {
    /**
     * A balancing shift (`IAutoMovieMotionHumanBalance`): one closed-form shift
     * of its part, scaled by its weight between its two event-named instants,
     * each field absent taking the law's recommendation. Absent, none: the
     * posture is the law's own kinematic one with no balance shift or
     * centre-of-mass reading.
     */
    balance?: IAutoMovieMotionHumanBalance;

    /** The exercise. */
    kind: IAutoMovieMotionHumanExercise.Kind;

    /**
     * Whole-number repetitions, at least one; 3 when absent. A repetition takes
     * the `tempo` seconds plus the kind's pause on top: 3.3 s for a squat at
     * its own pace, so 3 squats take about 9.9 s.
     */
    count?: number;

    /** A squat's depth; `parallel` when absent. */
    depth?: IAutoMovieMotionHumanExercise.Depth;

    /**
     * The eccentric lowering, bottom pause and concentric rise in seconds; the
     * kind's own pace when absent. `manner.pace` scales the three; the kind's
     * pause on top is its own.
     */
    tempo?: ITempo;

    /**
     * The lead leg of a lunge, a split squat or a step-up, the first lead of a
     * lunge twist, or the first leg raised; `right` when absent.
     */
    side?: "left" | "right";

    /**
     * The raised surface a step-up steps onto, such as a box's top; required
     * by `stepUp` and refused by the other kinds.
     */
    on?: IAutoMovieMotionTarget;

    /** How it is performed; refused by `stepUp`, which keeps its tempo. */
    manner?: IAutoMovieMotionManner;
  }

  /**
   * Capture cases of the standing exercises, three repetitions each from quiet
   * standing. The exercises.
   */
  export type Kind =
    | "squat"
    | "lunge"
    | "lungeTwist"
    | "splitSquat"
    | "stepUp"
    | "highKnees"
    | "buttKicks"
    | "jumpingJack";

  /** The hips' drop of a squat to a depth. A squat's depth by name. */
  export type Depth = "quarter" | "half" | "parallel";
}
