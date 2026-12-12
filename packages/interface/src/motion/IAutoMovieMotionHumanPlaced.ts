import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMoviePose } from "../pose/IAutoMoviePose";
import type { IAutoMovieMotionHumanArmAngles } from "./IAutoMovieMotionHumanArmAngles";
import type { IAutoMovieMotionHumanArmPlanned } from "./IAutoMovieMotionHumanArmPlanned";
import type { IAutoMovieMotionHumanBend } from "./IAutoMovieMotionHumanBend";
import type { IAutoMovieMotionHumanBody } from "./IAutoMovieMotionHumanBody";
import type { IAutoMovieMotionHumanHand } from "./IAutoMovieMotionHumanHand";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";

/**
 * An arm carried to a place of the air: the hand surface laid on a point with a
 * facing, the arm's reach, hold and return planned as one trajectory over the
 * span the law states and the fingers
 * shaped by the weight; without a span, the deprecated joint-space carry by the
 * weight. The exercise, stretching, dance and sport laws place their arms this
 * way, at named grid places of the body moved by their own curves.
 */
export namespace IAutoMovieMotionHumanPlaced {
  /** An arm laid at a place. */
  export interface IArm {
    /** The body. */
    body: IAutoMovieMotionHumanBody;

    /** The arm. */
    side: AutoMovieHumanSide;

    /** Seconds since the action's start the arm is written from. */
    start: number;

    /** Seconds since the action's start the arm is written until. */
    end: number;

    /** The arm's angles at weight 0. */
    rest: IAutoMovieMotionHumanArmAngles.IAngles;

    /**
     * How far the arm is from its rest to the place.
     *
     * @param t Seconds since the action's start.
     * @returns The weight in [0, 1]: 0 leaves the arm at `rest`, 1 lays the
     *   hand on the place.
     */
    weight(t: number): number;

    /**
     * The action's instants the arm's whole action is planned over, the reach
     * to the place, the hold on it and the return
     * (the carried arm's `span`), in the law's clock instants
     * or as the weight states them; the
     * deprecated joint-space carry when absent.
     */
    span?: IAutoMovieMotionHumanArmPlanned.ISpan;

    /** A planned arm group when both hands reach the same site together. */
    together?: IAutoMovieMotionHumanArmPlanned.ITogether;

    /**
     * The place at a second.
     *
     * @param posture The posture written so far in this frame.
     * @param t Seconds since the action's start.
     * @returns The point in world metres, the unit direction the surface faces
     *   (its normal, pointing away from the surface) and, when the hand's
     *   fingers must point a given way, that unit direction.
     */
    place(
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      projection?: (pose: IAutoMoviePose) => IAutoMoviePose,
    ): IPlace;

    /** The hand surface; the palm when absent. */
    surface?: IAutoMovieMotionHumanHand.Surface;

    /** The hand's shape; flat when absent. */
    shape?: IAutoMovieMotionHumanHand.Shape;

    /** The elbow's preset; the solved least-strain place when absent. */
    bend?: IAutoMovieMotionHumanBend.Arm;

    /**
     * Lets the hand spin freely about its surface's normal, for a hand whose
     * facing does the work and whose fingers' direction is only how it
     * happens to be turned: a palm pushing a ball, pressing a wall or resting
     * on a table.
     *
     * The place's `forward` becomes the preferred turn only. The arm planner
     * turns the hand about the normal through the contact as far as the arm
     * needs, the whole way round. It holds the facing and the contact point
     * exactly, to the planner's tolerance. With {@link sphere}, the
     * hand spins as a palm on a ball (`IAutoMovieMotionContactFreedomSphere`).
     * Without it, it spins as a face on a plane
     * (`IAutoMovieMotionContactFreedomSlab`, unbounded). A place that names
     * no `forward` has no turn to free, so the flag changes nothing there.
     *
     * Use it only where any turn of the fingers reads as natural. To limit
     * the spin to a range (a phone's screen against the ear), or to hold a
     * grip that may roll on a bar, declare
     * `IAutoMovieHumanLimbGoal.freedom` on a goal of your own instead. When
     * absent, the place's attitude is weighed against the arm's comfort rather
     * than held exactly.
     *
     * Variation: the spin is planned, not drawn from the seed. Skill and
     * seed change it only through the place they move.
     */
    roll?: true;

    /**
     * Lays the hand on a ball (one it pushes, presses or dribbles) and lets
     * its contact move round the ball where the arm reaches it more easily.
     *
     * The place's point is on the ball's surface. Its facing points away from
     * the ball, and the centre lies {@link ISphere.radius} metres behind the
     * point, against the facing. The arm planner may move the contact round
     * the centre about two axes: across the fingers, so the palm rolls
     * toward the fingertips, and along them, so it rolls to the hand's sides.
     * The palm's normal stays the ball's normal there. Each turn runs either
     * way up to the band where the palm, its half breadth `e` either side of
     * its centre, still covers the place's point: `sin(band) = e / radius`,
     * 90 degrees once the radius is no more than `e`. The planner resolves
     * that band to the turn that moves the contact one millimetre. The contact
     * stays on the law's point when the place names no `forward`.
     *
     * Use it for a held or pressed ball only. For a ball the hand meets in
     * flight, use the catch (`IAutoMovieMotionHumanCatchObject`) instead.
     * Combine it with {@link roll}
     * to also free the spin about the palm's normal. The place is held as it
     * is when absent.
     *
     * Variation: the planner chooses the contact deterministically from the
     * trajectory. Skill and seed change it only through the place.
     */
    sphere?: IAutoMovieMotionHumanPlaced.ISphere;
  }

  /** The ball a placed hand lies on ({@link IArm.sphere}). */
  export interface ISphere {
    /**
     * The ball's radius, metres, positive: the distance from its centre to
     * the place's point.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * Releases the ball at this many seconds from the action's start, as a
     * push or a throw lets it go.
     *
     * The hand meets the ball exactly at this second, with no gap, as a last
     * touch (`IAutoMovieHumanLimbGoal.touch`). After it the hand carries
     * nothing. Its wrist keeps following the place's path, but its turn, its
     * contact and its task limits are no longer held, so the arm planner
     * leaves the hand free to relax. The ball is held for the whole span
     * when absent. It must lie within the arm's `start` to `end`.
     */
    end?: number;
  }

  /** A hand-surface target placed in world coordinates. */
  export interface IPlace {
    /** Desired hand-surface point in world metres. */
    point: IAutoMovieVector3;
    /** Desired hand-surface normal in world coordinates. */
    facing: IAutoMovieVector3;
    /** Preferred fingers direction; absent uses the default facing construction. */
    forward?: IAutoMovieVector3;
  }

  /**
   * Where the wrist stands when a hand surface lies on a place. The input place
   * is the point, the direction the surface
   * faces and where the fingers point.
   */
  export interface IWristPlace extends IPlace {
    /** Preferred fingers direction in world coordinates. */
    forward: IAutoMovieVector3;
  }
}
