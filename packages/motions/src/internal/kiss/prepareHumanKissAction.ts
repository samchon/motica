import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanKiss,
} from "@automovie/interface";

import { HUMAN_KISS_INTERRUPTS } from "./HUMAN_KISS_INTERRUPTS";
import { prepareHumanKissRegion } from "./prepareHumanKissRegion";

/**
 * Prepare the kiss's entered base, arm or head track, and phases.
 *
 * A kiss while standing or seated: the lips brought to a partner's region (a
 * cheek, the forehead, the crown, the lips, the back of a hand) by a lean from
 * the hips and the spine and neck (`AutoMovieMotionHumanTrunk.head`, the mouth
 * on the region, read where the partner is), the head turned `TURN` degrees for
 * a cheek or the lips so the noses stay clear: to the right unless `side` says
 * otherwise (Guntürkün 2003 observed a two-to-one rightward bias, which
 * Sedgewick et al. 2019 did not find, so the side is a parameter). The mouth
 * goes over the free-space transport of its travel, stays `HOLD` and comes
 * back over the same transport. When the lean, the spine and the neck leave
 * the mouth short, the knees sink for a region below it or the heels rise for
 * one above it, by the least amount that closes the miss; a region none of
 * these brings the mouth to is refused on `region`, with the head command's
 * miss as its reason.
 *
 * A shared hand kiss (`handRole`) is a meeting (`AutoMovieMotionHumanMeeting`,
 * kind `kissHand`): the presenter's hand comes to the meeting's frame, back up,
 * and the kisser's mouth to the same frame at the same second.
 *
 * Events: `contact` when the lips arrive, `part` when they leave.
 */
export function prepareHumanKissAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKiss.IParams>,
): ReturnType<typeof prepareHumanKissRegion> {
  const result: ReturnType<typeof prepareHumanKissRegion> = prepareHumanKissRegion(context);
  return result.success
    ? { ...result, value: { ...result.value, interrupts: HUMAN_KISS_INTERRUPTS } }
    : result;
}
