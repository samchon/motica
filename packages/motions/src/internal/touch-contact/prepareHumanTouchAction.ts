import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTouch,
} from "@automovie/interface";

import { HUMAN_TOUCH_INTERRUPTS } from "./HUMAN_TOUCH_INTERRUPTS";
import { HUMAN_TOUCH_OVERLAY } from "./HUMAN_TOUCH_OVERLAY";
import { act } from "./prepare-human-touch-action/act";

/**
 * Prepare the contact phrase and its arm parts.
 * When the count is not a positive whole number, the hold is negative, the
 * clearance is not positive, the region is out of reach, `prop` names a prop
 * the hand does not hold or a point it lacks, or observed tracking is asked
 * of anything but one bare hand on a prop.
 *
 * One or both hands touch a partner's or the performer's own region with a tap,
 * pat, stroke, rub, press, squeeze, hold or scratch (Jung et al. 2017). Social
 * touches and self-directed touches are rows of this one law, each stating
 * effector, region, kind and timing.
 *
 * The act is data over the authoring owners. The hand reaches its region in the
 * free-space transport time of its travel (`AutoMovieMotionHumanReach.measure`,
 * `transport` phase), repeats the kind's stroke `count` times
 * (`AutoMovieMotionHumanRepeat`: a lift off the region along its normal for a
 * tap or a pat, a slide along the region for a stroke, a rub or a scratch),
 * holds, and returns over the same transport (`AutoMovieMotionHumanReach.arm`,
 * or `both` for two hands). A region beyond the arm recruits the body by the
 * reach's recourse ladder: a grounded body rises, leans, turns and takes one
 * step toward a region off its own body; a seated or carried body only leans.
 * One hand's hold of a prop affordance that declares a grip takes it as a grip
 * does, without carrying the prop (`AutoMovieMotionHumanGrip.on`).
 *
 * Events: `ready` on the region (`strokeStart`), `strokeEnd` after the
 * repetitions, `relax` leaving. A touch may be cut before it arrives or from
 * `relax` on, into standing, a walk, a gesture or another touch, the declined
 * handshake's rule.
 */
export function prepareHumanTouchAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTouch.IParams>,
  duration?: number,
): ReturnType<typeof act> {
  const prepared: ReturnType<typeof act> = act(context, duration);
  if (!prepared.success) return prepared;
  return {
    ...prepared,
    value: {
      ...prepared.value,
      interrupts: HUMAN_TOUCH_INTERRUPTS,
      overlay: HUMAN_TOUCH_OVERLAY,
    },
  };
}
