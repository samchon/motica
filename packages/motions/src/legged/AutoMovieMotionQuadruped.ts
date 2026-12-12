import type { IAutoMovieMotionLegged } from "@automovie/interface";

import {
  attend as attendImplementation,
  shake as shakeImplementation,
  sit as sitImplementation,
  stand as standImplementation,
} from "../internal/nonhuman-locomotion/quadruped";

/**
 * Prepare supported quadruped acts as keyed entity plans.
 *
 * The paired posture endpoints follow Cheetah-Software `c71c5a1`,
 * `user/MIT_Controller/FSM_States/FSM_State_RecoveryStand.cpp`, `_StandUp`.
 * Packard and Alvarez's Canid Ethogram, A1, defines the standing and seated
 * supports. Give times for the rig and take being authored.
 */
export namespace AutoMovieMotionQuadruped {
  /** The body, ground and timing of a transition between standing and sitting. */
  export interface ITransition<
    Gait extends string,
    Effector extends string,
    Link extends string,
  > extends Omit<
    IAutoMovieMotionLegged.IPose<Gait, Effector, Link>,
    "keys" | "shakes"
  > {
    /** The film second of the initial posture. */
    start: number;

    /** The film second of the final posture, strictly after `start`. */
    end: number;

    /** Optional local link turns in degrees at the seated endpoint. */
    seatedTurns?: IAutoMovieMotionLegged.IPoseKey<Effector, Link>["turns"];
  }

  /** The body, ground and axial roll window for a standing shake. */
  export interface IShake<
    Gait extends string,
    Effector extends string,
    Link extends string,
  > extends Omit<
    IAutoMovieMotionLegged.IPose<Gait, Effector, Link>,
    "keys" | "shakes"
  > {
    /** Roll window in film seconds, cycles per second and degrees. */
    window: IAutoMovieMotionLegged.IPoseShake<Link>;
  }

  /** A planted attention turn with an optional subsequent sit. */
  export interface IAttend<
    Gait extends string,
    Effector extends string,
    Link extends string,
  > extends Omit<
    IAutoMovieMotionLegged.IPose<Gait, Effector, Link>,
    "keys" | "shakes"
  > {
    /** Film second of the initial square stand. */
    start: number;

    /** Film second when the turn begins, after `start`. */
    cue: number;

    /** Film second when the turn reaches the authored angles, after `cue`. */
    focused: number;

    /** Local spherical joint angles in degrees for the attended pose. */
    turns: NonNullable<IAutoMovieMotionLegged.IPoseKey<Effector, Link>["turns"]>;

    /** Film second to complete a sit, after `focused`, using a pelvis effector. */
    seated?: number;
  }

  /**
   * Lower a square-standing animal to its haunches.
   *
   * Provide a pelvis effector and four reachable paw or hoof plants. The
   * plan holds its seated pose after `end`. At the keys it publishes
   * `stand1` and `sit2`.
   *
   * @returns The entity plan or the refusal from `AutoMovieMotionLegged.pose`.
   */
  export function sit<
    Gait extends string,
    Effector extends string,
    Link extends string,
  >(
    props: ITransition<Gait, Effector, Link>,
  ): IAutoMovieMotionLegged.IPoseResult<Link> {
    return sitImplementation<Gait, Effector, Link>(props);
  }

  /**
   * Rise from the haunches to a square stand.
   *
   * Give the same ground and seated turns as the preceding sit to match its
   * seated endpoint. The plan holds its standing pose after `end`. At the
   * keys it publishes `sit1` and `stand2`.
   *
   * @returns The entity plan or the refusal from `AutoMovieMotionLegged.pose`.
   */
  export function stand<
    Gait extends string,
    Effector extends string,
    Link extends string,
  >(
    props: ITransition<Gait, Effector, Link>,
  ): IAutoMovieMotionLegged.IPoseResult<Link> {
    return standImplementation<Gait, Effector, Link>(props);
  }

  /**
   * Turn the head of a square-standing animal on cue and optionally sit.
   *
   * `stand1` and `stand2` bound the neutral hold. `stand3` marks the focused
   * pose. When `seated` is supplied, `sit4` marks the supported sit and keeps
   * the same local head turn. Supply the angles for the rig and shot.
   *
   * @param props The body, ground, film seconds and authored joint angles.
   * @returns The entity plan or the refusal from `AutoMovieMotionLegged.pose`.
   */
  export function attend<
    Gait extends string,
    Effector extends string,
    Link extends string,
  >(
    props: IAttend<Gait, Effector, Link>,
  ): IAutoMovieMotionLegged.IPoseResult<Link> {
    return attendImplementation<Gait, Effector, Link>(props);
  }

  /**
   * Roll the selected links about their twist axes while standing square.
   *
   * The links must be unlocked spherical joints outside the support chains,
   * each with a declared twist range that holds the amplitude both ways
   * (`shakes[i].amplitude`). The roll tapers
   * to rest at the window boundaries, published as `stand1` and `stand2`.
   * Supply the rate and amplitude for the animal and the shot. Dickerson,
   * Mills and Hu (2012), doi:10.1098/rsif.2012.0429, fig. 1b, measures axial roll.
   *
   * @returns The entity plan or the refusal from `AutoMovieMotionLegged.pose`.
   */
  export function shake<
    Gait extends string,
    Effector extends string,
    Link extends string,
  >(
    props: IShake<Gait, Effector, Link>,
  ): IAutoMovieMotionLegged.IPoseResult<Link> {
    return shakeImplementation<Gait, Effector, Link>(props);
  }
}
