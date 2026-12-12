import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionHumanFrame } from "./IAutoMovieMotionHumanFrame";

/**
 * Climbing a vertical fixed ladder from the floor before it, in the four-beat
 * ipsilateral pattern: right hand, right foot, left hand, left foot, one limb
 * moving at a time, so three limbs always hold the ladder (Jensen and Holland
 * 2020, Int J Environ Res Public Health 17:2897).
 *
 * The goals are rungs: the ladder is a prop of the scene, a fixture
 * (`IAutoMovieMotionHumanProp.fixed`) that the hands grip and never carry, and
 * its rungs are its own `rung1` upward (the ladder's affordances), read
 * where the ladder stands at the action's start. The rungs' spacing must lie in
 * OSHA 1910.23(b)(2)'s 25 to 36 cm and their line be upright; the climber
 * stands before the ladder, facing it within `FACING` degrees, the toes within
 * `NEAR` of the rungs and between the rails. A ladder that is no fixture,
 * leans, has too few rungs above the hands, or one the climber stands away
 * from, is refused. Each foot stands with its ball on a rung's top, and each
 * hand grips a rung (Jensen and Holland found rungs used in 59 of 80 tasks) at
 * the rung nearest the shoulder's height above the feet. First both hands reach
 * their rungs, then every beat moves one limb up one rung: a foot on a
 * minimum-jerk arc that clears the rung below by `CLEARANCE`, a hand on a
 * minimum-jerk path. The pelvis stays `BACK` leg lengths behind the rungs and
 * rises with the feet, lowered wherever a planted leg could not reach. Each
 * beat takes `BEAT` seconds (provisional), scaled by the manner's tempo.
 * Events: `handsOn`, then per beat `<limb>Release<n>` and `<limb>Contact<n>`,
 * the limb one of `rightHand`, `rightFoot`, `leftHand`, `leftFoot`.
 *
 * Support climbing, the model of the ladder, the rope and the tree: one limb
 * moves at a time so three contacts always bear, each move a beat. A ladder is
 * climbed at four beats a rung, at a cadence read at the climber's skill
 * between the 17 and 34.5 rungs a minute measured on short fixed ladders
 * (Barron et al. 2017), so a beat lasts 0.44 to 0.88 s. A rope's beat is the
 * defaults key `rope.beat` and a rope climb moves a hand `rope.step` arm
 * lengths a beat, both provisional. `manner.pace` scales the beat (`1.5` makes
 * it 1.5 times faster).
 *
 * Not yet: the two-beat patterns, rail grips, climbing down, the top-out, and
 * hanging, traversing, mantling and vaulting (not yet staged); the A8 `bar` and
 * `ledge` kinds the core owns.
 */
export namespace IAutoMovieMotionHumanLadder {
  /** A ladder as the plan resolved it. */
  export interface ILadder {
    /**
     * The ladder's floor frame: origin at its foot under the rungs' middle, the
     * heading the climber faces it by.
     */
    frame: IAutoMovieMotionHumanFrame;

    /**
     * The rungs' distance ahead in that frame, metres: 0, the frame's origin
     * lying in their plane.
     */
    ahead: number;

    /**
     * The rung spacing, metres, from 0.25 to 0.36 (OSHA 1910.23(b)(2)); it sets
     * the climb's rise per beat cycle (`climbLadder.BEAT`).
     *
     * @minimum 0.25
     * @maximum 0.36
     */
    spacing: number;

    /** How many rungs the ladder has. */
    count: number;

    /** A rung's radius, metres. */
    radius: number;

    /**
     * The rungs' clear width between the rails, metres; unbounded when the rung
     * declares no length.
     */
    width: number;

    /** Measured rungs in ordinal order when resolved from a scene prop. */
    rungs?: readonly IRung[];
  }

  /** The unchanged material frame and size of one authored rung. */
  export interface IRung {
    /** The rung's named scene affordance. */
    id: string;
    /** The centre of the rung's axis in world metres. */
    center: IAutoMovieVector3;
    /** Unit axis along the rung toward the ladder's positive lateral side. */
    axis: IAutoMovieVector3;
    /** Outward unit normal of the rung's grip frame. */
    normal: IAutoMovieVector3;
    /** World vector from the axis to the top of the physical cylinder. */
    crown: IAutoMovieVector3;
    /** Cross-section radius, metres. */
    radius: number;
    /** Available grip length, metres. */
    width: number;
  }
}
