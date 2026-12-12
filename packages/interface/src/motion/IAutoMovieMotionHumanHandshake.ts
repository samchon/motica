import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * Plan both partners' handshake from one shared meeting and clock.
 *
 * Partners meet palm to palm, clasp, pump and release. Planted feet stay in
 * place. Seated partners may lean to reach. A gap beyond both partners'
 * feasible reach is refused. Partner entry poses must be available first, as
 * arranged by `AutoMovieMotionHumanChain.pair`.
 *
 * All outcomes publish `ready` and `relax`. A shake adds `clasp` and
 * `gripClosed` at `ready`, `shakeEnd` when its pumps end, and `release` at
 * `relax`, the hands held still between the last pump and the release. Only a
 * shake closes a hand on the partner's. Cutting into a stand before `ready` withdraws the
 * reach with continuous velocity.
 */
export namespace IAutoMovieMotionHumanHandshake {
  /** Parameters. */
  export interface IParams {
    /** The partner's subject id. */
    partner: string;

    /**
     * The shaking hand, the same for both partners; when absent, the dominant
     * hand of the partner whose subject sorts first, or of the offerer.
     */
    hand?: AutoMovieHumanSide;

    /**
     * Pump cycles, a whole number of at least 1; 2 when absent.
     *
     * @minimum 1
     * @multipleOf 1
     */
    count?: number;

    /**
     * This partner's part in the pair's outcome; `shake` when absent. `offer`
     * holds the hand out and takes it back unclasped while the partner
     * `refuse`s, standing or seated without reaching; a `shake` pairs with a
     * `shake`. State both partners' parts together: each partner plans its own
     * part from the shared meeting and does not read the other's.
     */
    outcome?: IAutoMovieMotionHumanHandshake.Outcome;
  }

  /** A partner's part in a handshake's outcome. */
  export type Outcome = "shake" | "offer" | "refuse";

  /** Where a standing body's chest and acting shoulder lie from its floor point. */
  export interface IStance {
    /** How high the shoulder joint stands above the floor, metres. */
    height: number;

    /** How far the sternum region lies ahead of the floor point, metres. */
    sternum: number;

    /** How far the shoulder joint lies ahead of the floor point, metres. */
    shoulder: number;

    /** How far the shoulder joint lies to the side of the floor point, metres. */
    across: number;
  }
}
