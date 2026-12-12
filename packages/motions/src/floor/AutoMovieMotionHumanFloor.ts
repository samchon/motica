import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrabWalk,
  IAutoMovieMotionHumanCrawl,
  IAutoMovieMotionHumanGetUp,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanLieOnSurface,
  IAutoMovieMotionHumanLogRoll,
  IAutoMovieMotionHumanRoll,
  IAutoMovieMotionHumanTurnOver,
} from "@automovie/interface";

import { floorBackwardRoll } from "../internal/floor/floorBackwardRoll";
import { floorBearCrawl } from "../internal/floor/floorBearCrawl";
import { floorCrabWalk } from "../internal/floor/floorCrabWalk";
import { floorCrawl } from "../internal/floor/floorCrawl";
import { floorCrawlDown } from "../internal/floor/floorCrawlDown";
import { floorForwardRoll } from "../internal/floor/floorForwardRoll";
import { floorGetUp } from "../internal/floor/floorGetUp";
import { floorInchworm } from "../internal/floor/floorInchworm";
import { floorLieDown } from "../internal/floor/floorLieDown";
import { floorLieOnSurface } from "../internal/floor/floorLieOnSurface";
import { floorLieStill } from "../internal/floor/floorLieStill";
import { floorRoll } from "../internal/floor/floorRoll";
import { floorSitCrossLegged } from "../internal/floor/floorSitCrossLegged";
import { floorSitSideways } from "../internal/floor/floorSitSideways";
import { logRoll as prepareLogRoll } from "../internal/floor/logRoll";
import { sitOnFloorImplementation } from "../internal/floor/sitOnFloorImplementation";
import { turnOver as prepareTurnOver } from "../internal/floor/turnOver";

/**
 * The floor templates: going down to the floor, moving over it and lying on a
 * surface. Play each template with `AutoMovieMotionHumanChain.play`.
 */
export namespace AutoMovieMotionHumanFloor {
  /**
   * Roll a lying body toward the chosen side, then let it settle.
   *
   * @param context The lying entry and the desired side.
   * @returns The prepared roll and settled cut window.
   */
  export function logRoll(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLogRoll>,
  ): ReturnType<typeof prepareLogRoll> {
    return prepareLogRoll(context);
  }

  /**
   * Reorient a lying body in quarter turns, keeping the pelvis in place.
   *
   * @param context The desired facing, turn side, support and optional hold.
   * @returns The prepared turn or a finding about the base, support or hold.
   */
  export function turnOver(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTurnOver>,
  ): ReturnType<typeof prepareTurnOver> {
    return prepareTurnOver(context);
  }

  /** Authored seconds for transferring from standing to hands and knees. */
  export interface ICrawlDown {
    /**
     * Positive seconds from entry until both palms plant.
     *
     * @exclusiveMinimum 0
     */
    toPalms: number;

    /**
     * Positive seconds from palm contact until the body settles.
     *
     * @exclusiveMinimum 0
     */
    settle: number;

    /** Seconds to hold the settled stance, zero when absent. */
    hold?: number;
  }

  /**
   * Lower from standing to hands and knees on level ground.
   *
   * The knees take weight before the hands plant at `palms`. `down` marks the
   * settled crouched base. Its contact windows continue through the hold, and
   * a crawl may take over from `down`. The authored seconds stay fixed under
   * skill, seed and tempo.
   *
   * @param context The standing entry and the authored descent and hold.
   * @returns The prepared descent with `down` decisive, or the entry, support
   *   or clock finding.
   * @see https://github.com/mit-biomimetics/Cheetah-Software/blob/c71c5a1/user/MIT_Controller/FSM_States/FSM_State_RecoveryStand.cpp#L104-L121
   * @mechanics delegated
   */
  export function crawlDown(
    context: IAutoMovieMotionHumanActionContext<ICrawlDown>,
  ): ReturnType<typeof floorCrawlDown> {
    return floorCrawlDown(context);
  }

  /**
   * Crawl along the entry heading for a whole number of cycles.
   *
   * Use `knees` for hands and knees, `bear` for hands and feet, or
   * `inchworm` to walk the hands out to a plank, draw the feet in and
   * rise. The default is three hands-and-knees cycles. The diagonal cycle
   * is provisionally 1.2 s at a 0.93 m hip and scales with the square root
   * of hip height. The base command applies manner and supplies the
   * liftoff and touchdown cues. `down` is decisive for the diagonal rows.
   * Patrick, Noah and Yang observed diagonal pairing among human crawl
   * coordination patterns.
   *
   * @param context The entry, crawl pattern, count and optional balance.
   * @returns The prepared crawl with its gait clock and support windows.
   * @throws {Error} As {@link AutoMovieMotionHumanBase.crawl}
   *   refuses an unsupported entry, invalid count or infeasible stance.
   * @see https://doi.org/10.1152/jn.91125.2008
   * @mechanics delegated
   */
  export function crawl(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrawl.IParams>,
  ): ReturnType<typeof floorCrawl> {
    return floorCrawl(context);
  }

  /**
   * Crawl on the hands and feet with the knees held above the floor.
   *
   * @param context The entry, count, manner and optional balance.
   * @returns The bear row of {@link crawl}, ending crouched.
   * @throws {Error} As {@link crawl}.
   * @mechanics delegated
   */
  export function bearCrawl(
    context: IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanCrawl.IParams, "kind">>,
  ): ReturnType<typeof floorBearCrawl> {
    return floorBearCrawl(context);
  }

  /**
   * Walk the hands out and the feet in, then rise to standing.
   *
   * @param context The entry, count, manner and optional balance.
   * @returns The inchworm row of {@link crawl}, with its plank and fold cues.
   * @throws {Error} As {@link crawl}.
   * @mechanics delegated
   */
  export function inchworm(
    context: IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanCrawl.IParams, "kind">>,
  ): ReturnType<typeof floorInchworm> {
    return floorInchworm(context);
  }

  /**
   * Lower to the floor and hold the chosen posture.
   *
   * To lie face down, kneel, place both hands and lower onto the front.
   * A kneeling or crouched entry skips the kneel. The modeled descent reverses
   * components of VanSant's floor rise (1988, Phys Ther 68:185-192,
   * doi:10.1093/ptj/68.2.185). Each stage uses a provisional 1.2 s, varied by
   * the performer's skill and seed and scaled by `manner`.
   *
   * The prone route emits `getDown`, `kneeContact` when entered standing,
   * `handsDown`, `prone` and `settled`. The `prone` and `settled` cues share
   * the instant the face-down hold starts. The base posture track supplies
   * that held pose at the terminal second. The `getUp` interrupt window runs
   * from `settled` to the action end.
   *
   * @param context The entry posture and authored position, hold and manner.
   * @returns The prepared motion ending lying or seated, or the hold or entry finding.
   * @mechanics delegated
   */
  export function lieDown(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLieDown.IParams>,
  ): ReturnType<typeof floorLieDown> {
    return floorLieDown(context);
  }

  /**
   * Lie down and hold the selected posture for three seconds.
   *
   * @param context The entry, optional lying position and manner.
   * @returns The three-second hold row of {@link lieDown}.
   * @mechanics delegated
   */
  export function lieStill(
    context: IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanLieDown.IParams, "hold">>,
  ): ReturnType<typeof floorLieStill> {
    return floorLieStill(context);
  }

  /**
   * Sit on the floor with both legs extended and hold for three seconds.
   *
   * @param context The entry and manner.
   * @returns The long-sit row of {@link lieDown}.
   * @mechanics delegated
   */
  export function sitOnFloor(
    context: IAutoMovieMotionHumanActionContext<Pick<IAutoMovieMotionHumanLieDown.IParams, "manner">>,
  ): ReturnType<typeof sitOnFloorImplementation> {
    return sitOnFloorImplementation(context);
  }

  /**
   * Sit cross-legged on the floor and hold for three seconds.
   *
   * @param context The entry and manner.
   * @returns The cross-legged row of {@link lieDown}.
   * @mechanics delegated
   */
  export function sitCrossLegged(
    context: IAutoMovieMotionHumanActionContext<Pick<IAutoMovieMotionHumanLieDown.IParams, "manner">>,
  ): ReturnType<typeof floorSitCrossLegged> {
    return floorSitCrossLegged(context);
  }

  /**
   * Sit with both legs folded to one side and hold for three seconds.
   *
   * @param context The entry and manner.
   * @returns The side-sit row of {@link lieDown}.
   * @mechanics delegated
   */
  export function sitSideways(
    context: IAutoMovieMotionHumanActionContext<Pick<IAutoMovieMotionHumanLieDown.IParams, "manner">>,
  ): ReturnType<typeof floorSitSideways> {
    return floorSitSideways(context);
  }

  /**
   * Crouch, tuck and roll forward, then rise.
   *
   * @param context The entered performer.
   * @returns The forward row of {@link roll}, with its tuck and rise cues.
   * @mechanics delegated
   */
  export function forwardRoll(
    context: IAutoMovieMotionHumanActionContext,
  ): ReturnType<typeof floorForwardRoll> {
    return floorForwardRoll(context);
  }

  /**
   * Crouch, tuck and roll backward, then rise.
   *
   * @param context The entered performer.
   * @returns The backward row of {@link roll}, with its tuck and rise cues.
   * @mechanics delegated
   */
  export function backwardRoll(
    context: IAutoMovieMotionHumanActionContext,
  ): ReturnType<typeof floorBackwardRoll> {
    return floorBackwardRoll(context);
  }

  /**
   * Rise from the floor to standing.
   *
   * From the front, press through both palms, move onto hands and knees,
   * half-kneel and stand. An entry on hands and knees starts at the half kneel.
   * From the back, the default is to sit and squat. Set `pattern` to `rotation`
   * to roll onto the front and rise through the same route.
   * From a seat on the floor, plant both feet and press through the hands
   * before lifting into the squat.
   *
   * VanSant (1988, Phys Ther 68:185) describes the two patterns. Ulbrich et al.
   * (2000, J Am Geriatr Soc 48:1626) measured 2.6 s for young adults rising
   * from supine. The relative timing of the stances is provisional.
   *
   * Emits each arrival cue and ends at `standing`, the decisive instant.
   *
   * @param context The displayed floor entry, pattern, leading foot and manner.
   * @returns The prepared motion, ending standing.
   * @throws {Error} `base` on an unsupported entry.
   * @mechanics delegated
   */
  export function getUp(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGetUp.IParams>,
  ): ReturnType<typeof floorGetUp> {
    return floorGetUp(context);
  }

  /**
   * Roll over the floor, forward or backward, from a crouch back to a crouch.
   *
   * The body crouches, tucks, turns over and rises over
   * `AutoMovieMotionHumanBase.roll`. The crouch and the rise each take the
   * roll's crouch time and the turn its turn time, read at the performer's
   * skill and scattered per occurrence (provisional, missing: crouch, rise and
   * turn timing in floor rolls).
   *
   * Events: `tucked`, `over`, `rolled` and `risen`.
   *
   * @param context The occurrence, with the roll's `direction` (`forward` when
   *   absent).
   * @returns The prepared motion.
   * @mechanics delegated
   */
  export function roll(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRoll.IParams>,
  ): ReturnType<typeof floorRoll> {
    return floorRoll(context);
  }

  /**
   * Walk chest-up on the hands and feet to a place on the floor.
   *
   * The body lowers onto the four supports, then walks its cycles to `to` over
   * `AutoMovieMotionHumanBase.crabWalk`, whose cycle count the distance sets
   * (`AutoMovieMotionHumanBase.crabCycles`). The settle and each cycle are read
   * at the performer's skill and scattered per occurrence (provisional,
   * missing: timing of the shift onto the four supports and stride periods
   * during chest-up crawling).
   *
   * Events: `settled` on the four supports and `arrived`.
   *
   * @param context The occurrence, with the destination `to` and the walk's
   *   options.
   * @returns The prepared motion.
   * @mechanics delegated
   */
  export function crabWalk(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrabWalk.IParams>,
  ): ReturnType<typeof floorCrabWalk> {
    return floorCrabWalk(context);
  }

  /**
   * Lie down on a raised surface from sitting on its edge, or sit back up.
   *
   * The body lowers from the edge seat to `position` (supine by way of the
   * side, as adults do; `lateral` directly), or rises from lying back to the
   * edge seat (`rise`), over `AutoMovieMotionHumanBase.lieOn`. Each stage takes
   * about 1.2 s, read at the performer's skill and scattered per occurrence
   * (provisional, missing: timing and trial variation as adults move between an
   * edge seat and lying), and the end is held `hold` seconds (0 when absent).
   *
   * Events: `lateral` when passed, the arrival (`supine`, `lateral` or
   * `seated`) and `settled`, the decisive instant.
   *
   * @param context The occurrence, with the `prop`, its `edge` and `surface`,
   *   the `position`, `rise`, `hold` and `manner`.
   * @returns The prepared motion or the finding and any completed floor stage.
   * @mechanics delegated
   */
  export function lieOnSurface(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLieOnSurface>,
  ): ReturnType<typeof floorLieOnSurface> {
    return floorLieOnSurface(context);
  }
}
