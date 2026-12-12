import type { AutoMovieMotionHumanActionName } from "./AutoMovieMotionHumanActionName";
import type { IAutoMovieMotionHumanActionParams } from "./IAutoMovieMotionHumanActionParams";
import type { IAutoMovieMotionHumanHitTrack } from "./IAutoMovieMotionHumanHitTrack";
import type { IAutoMovieMotionHumanResponse } from "./IAutoMovieMotionHumanResponse";

/**
 * The authoring inputs of a person's chain, `AutoMovieMotionHumanChainCore` in
 * `@automovie/motions`: what follows an action's name in `act`, and the instant
 * `sync` times the last action to.
 */
export namespace IAutoMovieMotionHumanChainCore {
  /**
   * What follows the name in `act`: the action's parameters and an optional
   * anchor. The parameters may be left out only when every one of them is
   * optional.
   */
  export type Arguments<Name extends AutoMovieMotionHumanActionName> =
    {} extends IAutoMovieMotionHumanActionParams[Name]
      ? [params?: IAutoMovieMotionHumanActionParams[Name], anchor?: string]
      : [params: IAutoMovieMotionHumanActionParams[Name], anchor?: string];

  /** An instant to meet, and which instant of the synced action meets it. */
  export interface ISync {
    /**
     * The anchor of an action placed earlier in the composition, or the name of
     * a cue track; given unless `hit` is.
     */
    of?: string;

    /**
     * A hit instead of a named instant: the `index`-th hit on the struck
     * subject `on` (from 0), by the striking prop or anchored striker `by` when
     * given. Its strikers are composed before the struck performer, so the hit
     * is known when this action is placed. A reaction synced
     * to a hit on its own performer goes in a chain of its own, composed after
     * the strikers' chains: inside the performer's main chain the hit track is
     * empty. Two people who strike and answer each other are composed as
     * alternating time-ordered chains, each segment's first action synced to an
     * anchor of the other and its last a hold the next sync cuts.
     */
    hit?: IAutoMovieMotionHumanHitTrack.IHit;

    /**
     * Which instant of it: one of its events, or `start` or `end`. Absent, an
     * action's decisive instant (a strike's `impact`, a defence's `contact`) or
     * else its start; a cue track always needs one. A punch has `launch`,
     * `impact` and `recovered` (`shown` instead of `impact` when it feints); a
     * kick `launch`, `chamber`, `impact` and `replant`; a defence `read`,
     * `set`, `contact` and `recovered`.
     */
    event?: string;

    /**
     * Which occurrence of that event, from 0, where it repeats, as a track's
     * beats do; 0 when absent.
     *
     * @minimum 0
     * @multipleOf 1
     */
    index?: number;

    /**
     * The synced action's own instant that falls there: one of its events; its
     * start when absent.
     */
    align?: string;

    /** Seconds after the instant named; negative is before. 0 when absent. */
    offset?: number;

    /**
     * A delay drawn per performer and added after `offset`: `reaction` for a
     * person answering the cue (a command, a shot), shortened by the
     * preparatory word when the track names one
     * (`AutoMovieMotionHumanCue.orders`), or a stated normal for a deliberate
     * pause. Keyed by the performer, the synced
     * action's id and `latency`, so it is the performer's own and no other draw
     * moves. None when absent.
     */
    latency?: IAutoMovieMotionHumanResponse.Latency;
  }
}
