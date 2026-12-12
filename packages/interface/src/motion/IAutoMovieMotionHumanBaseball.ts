import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionHumanRacket } from "./IAutoMovieMotionHumanRacket";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * Baseball and softball fielding positions and the prepared batting stance.
 * In the fielding positions, the performer throws with the dominant hand and
 * gloves the other; the bare glove hand stands for the glove.
 *
 * - Catcher's crouch: the deep squat on raised heels (`AutoMovieMotionHumanEveryday.crouch`'s
 *   `full` depth: the knees flexed 150 degrees, Escamilla 2001, and the trunk
 *   inclined 32.9 degrees, Endo, Miura and Sakamoto 2020), the glove's palm
 *   held open toward the pitch, fingers up, at `glove`; the throwing hand
 *   hangs from its shoulder beside its own leg.
 * - Ground ball: the parallel squat on flat heels (the `partial` depth: the
 *   knees flexed 100 degrees, Escamilla 2001, and the trunk inclined 34.7
 *   degrees, Kasahara et al. 2024), the glove's middle fingertip, the
 *   longest, on the floor a forearm ahead of the feet (the `floor` place),
 *   the reach leaning the trunk as far as the floor needs; the throwing palm
 *   faces the glove's palm a baseball's diameter above it, ready to cover the
 *   ball. With `grounder`, the non-throwing hand instead fits and takes the
 *   moving ball on its anchored path at `ready`.
 *
 * Each is a phrase: into the position over the squat's descent, held, and
 * back to standing over the same time, the times of
 * `AutoMovieMotionHumanEveryday.crouch`'s depth.
 *
 * The batting stance uses the actor's authored soles, lean and bat pose. Both
 * hands hold the named bat through the address. The swing and pitch are
 * separate actions.
 */
export namespace IAutoMovieMotionHumanBaseball {
  /** Parameters. */
  export interface IParams {
    /** The position. */
    kind: IAutoMovieMotionHumanBaseball.Kind;

    /**
     * Seconds the position is held, at least 0: the author's, since no source
     * times a fielder's wait for the pitch or the ball.
     *
     * @minimum 0
     */
    hold: number;

    /**
     * Where the catcher presents the glove's palm: its centre from the
     * standing pelvis along the performer's root frame as the action begins
     * (`+Z` ahead, `+Y` up, `+X` to the performer's left), metres, held there
     * in the world while the squat lowers the body. The origin is where the
     * pelvis stands over the rig origin at rest, so `{ x: 0.1, y: -0.3, z:
     * 0.55 }` sets a target a little below the standing hip, ahead of the
     * knees. No measured study places a catcher's target, so the author
     * does. Required for `catcherCrouch`; `groundBall` ignores it.
     */
    glove?: IAutoMovieVector3;

    /** The anchored ball fielded at `ready` when playing `groundBall`. */
    grounder?: IGrounder;

    /** The held bat for a batting stance. Omit to rehearse without one. */
    bat?: string;

    /** The foot, trunk and hand or bat targets for `battingStance`. */
    address?: IAutoMovieMotionHumanRacket.IAddress;

    /** How it is performed. */
    manner?: IAutoMovieMotionManner;
  }

  /** A moving ground ball from an earlier anchored playing. */
  export interface IGrounder {
    /** The loose ball carried by the source playing's launch. */
    ball: string;

    /** The anchor of the playing that sent the ball. */
    partner: string;

    /** The fielder's worn glove. Omit to catch with the bare receiving hand. */
    glove?: string;
  }

  /** Positions available before a pitch, catch or swing. */
  export type Kind = "catcherCrouch" | "groundBall" | "battingStance";
}
