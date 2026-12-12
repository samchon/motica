import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionHumanCustody } from "./IAutoMovieMotionHumanCustody";

/**
 * Move a load along the floor by two handles or press it in place with open
 * palms.
 *
 * The hold is the sled push's: the hands reach the handles where
 * the load stands, close on them and are carried with the chest, so the gripped
 * load goes where the hands go; the push's grasp search, its sink onto bent
 * knees and its refusal of a handle out of reach are its own. What the haul
 * sets is the way and the trunk's lean:
 *
 * - `push`: the walk goes forward to `to`, the trunk leaning into the load.
 * - `pull`: the walk goes backward to `to`, the body keeping the heading it
 *   enters with, so it faces the load it draws, the trunk leaning back.
 * - `drag`: the walk goes forward to `to` with the handles behind the body, the
 *   trunk leaning forward.
 *
 * The declared load is the resistance Lett and McGill (2006) measured at its
 * level, which `AutoMovieMotionHumanCustody.measurePush` balances at the
 * handles' height into the trunk's lean and the walk's pace, so a heavier load
 * leans the trunk further and walks it slower, never faster than the walk's
 * slow gait. A load that does not move (`moves: false`) is pressed for
 * `duration` seconds standing in place, with both feet planted and the palms
 * bearing on two named material faces. A round bar presents its wall opposite
 * the force. A flat pad presents its authored outward face. A stationary
 * `pull` presses backward against a face that supports that direction.
 */
export namespace IAutoMovieMotionHumanPushPull {
  /** Parameters. */
  export interface IParams {
    /** The subject id of the load. */
    prop: string;

    /** The direction of travel or stationary pressure. */
    way: IAutoMovieMotionHumanPushPull.Way;

    /**
     * Where the walk goes, world metres; required unless the load does not
     * move.
     */
    to?: IAutoMovieVector3;

    /** The handle the left hand takes, an affordance id; `left` when absent. */
    left?: string;

    /** The handle the right hand takes, an affordance id; `right` when absent. */
    right?: string;

    /**
     * The load's declared level (`IAutoMovieMotionHumanCustody.IHaulLean`);
     * `moderate` when absent. It is the resistance Lett and McGill (2006)
     * measured at that level, `light` 45.5 N, `moderate` 222.5 N and `heavy`
     * 400.5 N, which `AutoMovieMotionHumanCustody.measurePush` balances at the
     * handles' height into the trunk's lean and the walk's pace.
     */
    load?: IAutoMovieMotionHumanCustody.IHaulLean["load"];

    /**
     * Whether the load moves; `false` presses it standing in place for
     * `duration`; `true` when absent. A drag requires travel.
     */
    moves?: boolean;

    /**
     * Positive seconds of open-palm pressure. Required when `moves` is
     * `false`, for the interval from `press` to `release`.
     *
     * @exclusiveMinimum 0
     */
    duration?: number;
  }

  /** The direction of travel or stationary pressure. */
  export type Way = "push" | "pull" | "drag";
}
