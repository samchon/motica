import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPushPull,
  IAutoMovieMotionHumanRelease,
} from "@automovie/interface";

import { pushPull as pushPullPushPull } from "../internal/push-pull/pushPull";
import { release as throwingRelease } from "../internal/throwing/release";

/**
 * A person releasing, moving or pressing a prop with their hands.
 */
export namespace AutoMovieMotionHumanPropActs {
  /**
   * Letting go: a hand opens on what it holds, and the held prop leaves it
   * (`IAutoMovieMotionHumanRelease.IParams`).
   *
   * The hand stays as the posture beneath carries it, the hold keeping the
   * prop in it, and opens at `open`, the decisive instant, a brief pause after
   * the entry. At `open` the prop is launched with the hand's own velocity
   * there (`AutoMovieMotionHumanCustody.launch`), so a drop from a still hand
   * falls and one from a moving carrier carries its speed. A prop that rests
   * on something the hand held back (an arrow on a drawn string) is loosed
   * along its line instead (`AutoMovieMotionHumanCustody.loose`), at the
   * launcher's speed plus the hand's velocity.
   *
   * It is performed over a carrier and claims only that hand.
   *
   * Events: `hold` and `open`.
   *
   * @param context The occurrence, with the hand, prop or launch bound.
   * @returns The prepared release.
   * @throws {Error} `affordance` on `hand` when the hand
   *   holds nothing and no prop is loosed.
   * @mechanics delegated
   */
  export function release(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRelease.IParams>,
  ): ReturnType<typeof throwingRelease> {
    return throwingRelease(context);
  }

  /**
   * Move a load by its two handles or press it in place with open palms
   * (`IAutoMovieMotionHumanPushPull.IParams`).
   *
   * The hands close on the handles where the load stands and carry it with the
   * chest along one level leg to `to`, the load keeping its entry offset. The
   * declared level is the resistance Lett and McGill (2006) measured it as
   * (`light` 45.5 N, `moderate` 222.5 N, `heavy` 400.5 N), which
   * `AutoMovieMotionHumanCustody.measurePush` balances into the trunk's lean
   * and the walk's pace. A pull keeps the entry heading, facing the load.
   * A drag walks forward with both handles behind the hips and leans
   * into the travel. In place, `Custody.press` fits open palms to the
   * material the force acts against, while both feet keep their plants.
   *
   * Events: `roll` at the start of travel, or `press` as the stationary
   * pressure starts. `release` ends either contact. Cuts to standing or
   * walking open at `release`.
   *
   * @param context The standing entry, the load and its named sites, plus the
   *   destination for travel or the dwell for stationary pressure.
   * @returns The prepared travel or press.
   * @throws {Error} `parameter` on a missing destination
   *   or positive dwell, or a stationary drag. The custody and walk commands
   *   admit the terrain, force, material, and grips against the current body.
   * @mechanics delegated
   */
  export function pushPull(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPushPull.IParams>,
  ): ReturnType<typeof pushPullPushPull> {
    return pushPullPushPull(context);
  }
}
