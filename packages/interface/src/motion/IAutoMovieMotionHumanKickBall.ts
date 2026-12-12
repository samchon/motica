import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * Kicking the ball prop lying before the support foot with the instep, from
 * standing: the kicking leg draws back, swings through the ball and on, and
 * returns to the stance.
 *
 * The goal is the foot on the ball: at `stroke` (contact) the kicking foot's
 * instep meets the back of the ball at its centre's height, on the level line
 * from the ball's centre toward `target`, driving along that line (Lees and
 * Nolan 1998, J Sports Sci 16:211, describe the instep kick). The ball's
 * centre and radius are its spherical collider's. The forward swing to the
 * contact takes 0.1 s (Wesson 2002, as cited by Kapidžić et al. 2014, J Hum
 * Kinet 42:81), and the foot meets the ball at its peak speed, 13.60 m/s for
 * a youth player to 20.3 m/s for a skilled adult (Kapidžić et al. 2014;
 * Levanon and Dapena 1998, Med Sci Sports Exerc 30:917), read at the
 * performer's skill. The backswing, the follow-through and the return have no
 * measured default and are authored. The support foot stays planted where it
 * stood and the arms keep their entry pose, so the ball must lie within the
 * kicking leg's reach of its hip; a farther ball is refused with the reach.
 * The manner's tempo scales every phase. Events: `ready` (the backswing
 * starts), `strokeStart` (the swing starts), `stroke` (contact), `strokeEnd`
 * (the follow-through ends), `relax`.
 *
 * Supply speed to launch the ball from its displayed place at `stroke` with
 * the authored velocity.
 */
export namespace IAutoMovieMotionHumanKickBall {
  /** Parameters. */
  export interface IParams {
    /** The ball's prop subject; its first collider is its sphere. */
    ball: string;

    /** The kicking foot; `right` when absent. */
    foot?: AutoMovieHumanSide;

    /** Where the ball is kicked toward; along the heading when absent. */
    target?: IAutoMovieMotionTarget;

    /**
     * The backswing's length, seconds, positive: the foot drawn back.
     *
     * @exclusiveMinimum 0
     */
    backswing: number;

    /**
     * The follow-through's length, seconds, positive: the foot running on
     * along the line past the contact.
     *
     * @exclusiveMinimum 0
     */
    followThrough: number;

    /**
     * The return's length, seconds, positive: the foot back to its stance
     * after the follow-through.
     *
     * @exclusiveMinimum 0
     */
    recovery: number;

    /**
     * Horizontal launch speed of the ball, m/s, positive, authored and never
     * derived from the leg. Omit for a contact-only kick: the foot meets the
     * ball and the ball is not launched.
     *
     * @exclusiveMinimum 0
     */
    speed?: number;

    /**
     * Upward launch speed of the ball, m/s, 0 or more; 0 (a ball launched
     * level) when absent. Read only with `speed`: a chip or a lofted kick
     * takes a larger value.
     */
    lift?: number;

    /** How it is performed. */
    manner?: IAutoMovieMotionManner;
  }
}
