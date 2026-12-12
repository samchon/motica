import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * A standing static stretch or yoga pose held and released: the neck side bend,
 * the cross-body shoulder stretch, the overhead side bend, the standing calf
 * stretch, the standing quadriceps stretch holding the ankle, the tree pose,
 * and the warrior I, warrior II and triangle poses (ACSM's Guidelines, 11th
 * ed.; the hold of 30 s, Bandy et al. 1997; B. K. S. Iyengar, Light on Yoga,
 * 1966).
 *
 * Each pose is a phrase: `enter` to `reachEnd` over 1.5 s (provisional, a
 * stretch is entered slowly), the hold, and the release over 1.5 s. The
 * intensity names the share of the joint's own range a stretch uses (`mild`
 * half, `moderate` deep), never more than the
 * range table allows.
 *
 * - Neck side bend: the neck and head bend to one side by the share of the
 *   neck's lateral range.
 * - Cross-body: the stretched arm crosses the chest until its wrist is beyond
 *   the other shoulder by a depth-scaled share of the hand breadth, and the
 *   other palm presses the stretched arm at its elbow.
 * - Overhead side bend: both arms overhead, palms facing, the spine and the
 *   chest bent to one side by the share of their lateral ranges, the pelvis
 *   level over the planted feet and the arms riding the chest.
 * - Calf: the stretched side's foot steps straight back into a split stance;
 *   the hips travel forward over a bending front knee, its shank upright,
 *   until the straight rear leg leans by the share of that ankle's
 *   dorsiflexion range with the heel down; the foot steps back beside the
 *   other after the release. The step takes a third of the entry and of the
 *   release.
 * - Quadriceps: the hips move over the standing foot, the other knee bends to
 *   at least 130 degrees (provisional) and as far as the same-side hand needs
 *   to hold the ankle.
 * - Tree: the hips over the standing foot, the other foot's sole on the inside
 *   of the standing calf halfway down its length, the knee turned out, the
 *   palms together before the chest.
 * - Warrior I, warrior II and triangle: the foot behind the `side` leg steps
 *   back into a split stance and lands turned out, so its ankle carries the
 *   rear leg's lean on both of its axes. Warrior I sinks over the
 *   front knee, its thigh at most level and its shank upright, the pelvis
 *   square, the back arched as far as the rear hip needs and the arms
 *   overhead. Warrior II sinks the same way with the pelvis opened toward the
 *   rear leg, the chest turned across the stance, the arms level along it and
 *   the head turned toward the front hand. Triangle keeps both legs straight
 *   and bends the trunk sideways over the front leg, the arms in one line
 *   across the chest and the head turned up toward the upper hand. Each joint
 *   goes the depth's share of its own range, so a pose is as deep as the first
 *   range it meets allows.
 *
 * Events: `enter`, `reachEnd`, `release`, with the phrase instants; the calf
 * stretch and the three yoga poses add `lift` as the foot leaves to step
 * back, `landed` as it lands behind, `gathered` as it leaves to step forward,
 * `returned` as it lands beside the other, and `settled` as the act stands on
 * both feet. Quadriceps and tree also report `lift`, `returned` and `settled`.
 * The stretched side is the one that lifts, and transfers its weight to the
 * opposite side before lifting. The hold's internal contacts bear no external
 * weight. A zero-second hold reaches the fitted pose and releases at once.
 *
 * Not drafted: seated and floor stretches, PNF, dynamic stretches and the flows
 * (sun salutation); they need floor supports for the hands and seat.
 */
export namespace IAutoMovieMotionHumanStretch {
  /** Parameters. */
  export interface IParams {
    /** The pose. */
    kind: IAutoMovieMotionHumanStretch.Kind;

    /**
     * The side stretched or lifted, or the front leg's side of a yoga pose on a
     * split stance; `right` when absent.
     */
    side?: "left" | "right";

    /**
     * Seconds held at the end of the range, at least 0, after 1.5 s to enter
     * and before 1.5 s to release; `HOLD` when absent (`stretch.HOLD`, 30 s,
     * Bandy et al. 1997).
     *
     * @minimum 0
     */
    hold?: number;

    /**
     * How far into the joint's own range (`stretch.INTENSITY`): `mild` half of
     * it, a gentle stretch; `moderate` deep, a working stretch or a held pose.
     * `moderate` when absent.
     */
    depth?: "mild" | "moderate";

    /** How it is performed. */
    manner?: IAutoMovieMotionManner;
  }

  /**
   * Capture cases of the standing stretches and yoga poses, each held 3 s on
   * the right side at moderate intensity from quiet standing. The poses.
   */
  export type Kind =
    | "neckSide"
    | "crossBody"
    | "overheadSide"
    | "calf"
    | "quadriceps"
    | "tree"
    | "warriorOne"
    | "warriorTwo"
    | "triangle";
}
