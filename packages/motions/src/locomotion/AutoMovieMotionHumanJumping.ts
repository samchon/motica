import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanJump,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../authoring/AutoMovieMotionHumanPhases";
import { placeHumanActionResult } from "../internal/action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../internal/action-preparation/prepareHumanPlan";
import { planJump } from "../internal/jump/planJump";
import { withContactWarnings } from "../internal/partner-contact/withContactWarnings";

/**
 * Jumps from the feet: a ballistic flight from one take-off to a landing.
 */
export namespace AutoMovieMotionHumanJumping {
  /**
   * A jump to a point (`IAutoMovieMotionHumanJump.IParams`): the push-off from
   * the planted foot, a ballistic flight, the landing and the rise to
   * standing.
   *
   * The take-off foot is the planted one the body's balance chooses; the root
   * rises over its ball and leaves at `sqrt(2 g apex)`, so gravity fixes the
   * flight, `sqrt(8 apex / g)` for a level landing. The feet land on `to`,
   * on the floor or on the top of the prop named `on`, the knees absorb and
   * the body rises to stand. `rotation` adds somersaults and twists in flight,
   * landing feet first. The push-off (0.34 s for a novice to 0.26 s for an
   * elite), the absorption (0.3 s) and the rise (0.55 s to 0.40 s) are read at
   * the jumper's timing skill, vary by take seed (12 % to 5 % scatter) and
   * scale with `manner.pace`, all provisional; the flight, which gravity
   * fixes, varies with none of them.
   *
   * Events: `takeoff`, `apex`, `touchdown` and `settled`.
   *
   * @param context The occurrence, with the landing point, apex and rotation
   *   bound.
   * @returns The prepared jump or its findings. Returns `base` when no foot
   *   is planted to push off from; `reach` on `apex` when the flight cannot reach the
   *   landing, and on `turns` when the rotation cannot land feet first;
   *   `parameter` on `turns` for an incomplete net rotation; `affordance` on
   *   `to` or `on` for a landing the feet cannot bear on.
   * @mechanics local the take-off, flight and landing keys and their
   *   ballistic clock (`planJump`)
   */
  export function jump(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanJump.IParams>,
  ): IAutoMovieResult<
    IAutoMovieMotionHumanPrepared,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanPrepared | null
  > {
    const planned: ReturnType<typeof planJump> = planJump(context);
    if (!planned.success) return planned;
    const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
    if (!placed.success && placed.value === null) return { ...placed, value: null };
    const motion: NonNullable<typeof placed.value> = placed.value!;
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"jump">> =
      AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "jump", length: motion.end, fixed: true, event: false },
        ],
      });
    if (!clock.success) return withContactWarnings(placed.success ? clock : { ...clock, errors: [...placed.errors, ...clock.errors] }, placed);
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { ...clock.value, events: (): never[] => [] },
      base: { ...placed, value: prepareHumanPlan(motion) },
      parts: [],
      ...(!placed.success || motion.decisive === undefined ? {} : { decisive: motion.decisive }),
    }), clock);
  }
}
