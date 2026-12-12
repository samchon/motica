import type { IAutoMovieMotionContactFreedomCone } from "./IAutoMovieMotionContactFreedomCone";
import type { IAutoMovieMotionContactFreedomCylinder } from "./IAutoMovieMotionContactFreedomCylinder";
import type { IAutoMovieMotionContactFreedomFixed } from "./IAutoMovieMotionContactFreedomFixed";
import type { IAutoMovieMotionContactFreedomHook } from "./IAutoMovieMotionContactFreedomHook";
import type { IAutoMovieMotionContactFreedomPath } from "./IAutoMovieMotionContactFreedomPath";
import type { IAutoMovieMotionContactFreedomRing } from "./IAutoMovieMotionContactFreedomRing";
import type { IAutoMovieMotionContactFreedomSlab } from "./IAutoMovieMotionContactFreedomSlab";
import type { IAutoMovieMotionContactFreedomSphere } from "./IAutoMovieMotionContactFreedomSphere";

/**
 * The turns, and for some contacts the slides, a held hand or foot may take
 * without breaking its hold, named by the shape of what it holds: a fist
 * rolling round a rail, a palm spinning on a ball, fingers hooked over a
 * strap, a hand going round a steering wheel.
 *
 * Declare one on a goal (`IAutoMovieHumanLimbGoal.freedom`) whenever the
 * contact's geometry leaves a turn free. The arm planner and the limb fit then
 * choose the free turn the arm or leg takes most comfortably, instead of
 * forcing the one the goal's rotation happens to name. Pick the variant by
 * the contact's shape:
 *
 * - a tool clamped in the hand, or a contact that must not turn: `fixed`;
 * - a palm on a ball: `sphere`;
 * - a power grip round a bar, rail or handle: `cylinder`;
 * - fingers hooked over a bar or strap, with no thumb round it: `hook`;
 * - a flat face on a plane (a palm on a table, a sole on a pedal): `slab`;
 * - a grip on a wheel's rim that may go round the wheel: `ring`;
 * - a held tool's line that may slope within a range (a saw on its cut):
 *   `cone`;
 * - a grip that may slide along a moving run (a rein, a rope, a handrail):
 *   `path`.
 *
 * For discrete alternatives a continuous freedom cannot express (a pinch or a
 * palm, an overhand or an underhand grip), use the goal's family
 * (`IAutoMovieHumanLimbGoal.family`) instead.
 *
 * Every direction is a unit vector in the hand's or foot's rest frame from its
 * joint (the wrist or the ankle), the frame `IAutoMovieHumanLimbGoal.contact`
 * is in. Every angle is in degrees and is measured from the site's own turn,
 * the goal's rotation. Put the goal's contact on the free axis, so the limb
 * turns about the line through its contact.
 *
 * The readers remove the free turn from the limb's turn off the goal's
 * rotation, then hold every other turn to the planner's tolerance, the angle a
 * joint is resolved to. The free turn is found by swing–twist decomposition
 * (Dobrowolski 2015, "Swing-twist decomposition in Clifford algebra",
 * arXiv:1506.05481). A bounded turn or slide is held at its bound, as a joint
 * range is. A freedom frees only what its variant names, and never loosens the
 * clearance or a joint's range. Nothing here is refused; a goal the limb
 * cannot meet within its freedom is refused by the planner as any held frame
 * is.
 *
 * A freedom is a plain declaration: skill and seed do not change it, and the
 * planner chooses within it deterministically from the trajectory.
 *
 * Absent on a goal, the goal's rotation is a strong preference rather than a
 * hold: the planner weighs the hand's turn off it against the arm's comfort.
 * Declaring any freedom, `fixed` included, makes the hold exact in every turn
 * the freedom does not free.
 */
export type IAutoMovieMotionContactFreedom =
  | IAutoMovieMotionContactFreedomFixed
  | IAutoMovieMotionContactFreedomSphere
  | IAutoMovieMotionContactFreedomCylinder
  | IAutoMovieMotionContactFreedomHook
  | IAutoMovieMotionContactFreedomSlab
  | IAutoMovieMotionContactFreedomRing
  | IAutoMovieMotionContactFreedomCone
  | IAutoMovieMotionContactFreedomPath;

/** Companion types of {@link IAutoMovieMotionContactFreedom}. */
export namespace IAutoMovieMotionContactFreedom {
  /**
   * How far round a ball a palm's contact may roll from its site
   * ({@link ISphere.round}).
   */
  export interface IRound {
    /**
     * The distance from the ball's centre to the site's contact, metres,
     * positive: the ball's radius plus the palm's stand-off on it. The centre
     * lies this far along the site's palm normal from the site.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * The largest turn of the contact about the ball's centre, degrees, in
     * any direction from the site, from 0 to 90. Take it as the arc the
     * palm's half breadth `e` spans on the ball, `asin(min(1, e / radius))`,
     * so the palm keeps covering the site.
     *
     * @minimum 0
     * @maximum 90
     */
    band: number;
  }

  /**
   * How far a contact may slide along a bar from its site
   * ({@link ICylinder.slide}), metres. Take it from the bar's usable length
   * less the hand's breadth, split about the site.
   */
  export interface ISlide {
    /**
     * The slide against the axis's direction, metres, at least 0.
     *
     * @minimum 0
     */
    back: number;

    /**
     * The slide along the axis's direction, metres, at least 0.
     *
     * @minimum 0
     */
    ahead: number;
  }

  /**
   * The bounds of a free turn about an axis from the site's, degrees
   * ({@link ISlab.turn}, {@link IRing.arc}). They need not be symmetric about
   * 0, and are mirrored with the limb.
   */
  export interface ITurn {
    /**
     * The least turn, degrees, from -180.
     *
     * @minimum -180
     */
    from: number;

    /**
     * The greatest turn, degrees, at least `from` and at most 180.
     *
     * @maximum 180
     */
    to: number;
  }
}
