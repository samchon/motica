import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * A one-handed tennis forehand that meets the live ball with the held racket
 * and returns it, from planted feet.
 *
 * The goal is the racket face on the ball: at `stroke` (contact), the `impact`
 * second, the face's centre meets the back of the ball, read live, on the
 * level line from the ball's centre toward `target`, driving along that line.
 * The ball's centre and radius are its spherical collider's. The forward swing
 * to the contact takes 0.26 s and runs on 0.065 s past it, and the racquet
 * head meets the ball at its peak speed, 31.1 m/s for a high-performance youth
 * player to 33.1 m/s for a professional, read at the performer's skill
 * (Landlinger et al. 2010, J Sports Sci Med 9:643, Tables 1 and 2). The
 * backswing fills the time before the swing; the return to the stance has no
 * measured default and is authored. The feet stay planted and the other arm
 * keeps its entry pose, so the ball must pass within the racket arm's reach;
 * a farther ball is refused with the reach. It takes no manner: the swing is
 * measured and the contact second is the ball's. Events: `ready` (the
 * backswing starts), `strokeStart` (the forward swing starts), `stroke` and
 * `contact` (both at the contact), `strokeEnd` (the forward swing ends),
 * `relax`.
 *
 * Supply speed to launch the ball from the face at `stroke` with the authored
 * velocity.
 */
export namespace IAutoMovieMotionHumanForehand {
  /** Parameters. */
  export interface IParams {
    /** The racket the striking hand holds: its `face` meets the ball. */
    tool: string;

    /** The ball's prop subject, read live; its first collider is its sphere. */
    ball: string;

    /** Where the ball is returned toward; along the heading when absent. */
    target?: IAutoMovieMotionTarget;

    /**
     * The contact's second from the action's start, above the 0.26 s forward
     * swing: the time before the swing is the backswing.
     */
    impact: number;

    /**
     * The return's length, seconds, positive: the racket back to the stance
     * after the forward swing ends.
     *
     * @exclusiveMinimum 0
     */
    recovery: number;

    /**
     * Horizontal launch speed of the ball, m/s, positive, authored and never
     * derived from the racket. Omit for a contact-only stroke: the face meets
     * the ball and the ball is not launched.
     *
     * @exclusiveMinimum 0
     */
    speed?: number;

    /**
     * Upward launch speed of the ball, m/s, 0 or more; 0 (a ball launched
     * level) when absent. Read only with `speed`.
     */
    lift?: number;

    /**
     * The racket hand, which must hold `tool`; the hand that holds it when
     * absent, the right when both do.
     */
    hand?: AutoMovieHumanSide;
  }
}
