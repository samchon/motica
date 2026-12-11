import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSwimImmersed,
} from "@automovie/interface";

import { swimmingButterfly } from "../internal/swimming/swimmingButterfly";
import { swimmingImmersed } from "../internal/swimming/swimmingImmersed";

/** Action templates for swimming on a declared water plane. */
export namespace AutoMovieMotionHumanSwimming {
  /**
   * Float, glide head first or perform one breaststroke in still water.
   *
   * Enter immersed with both hands free. The passive act emits `afloat` at
   * zero. The breaststroke emits `stroke1` at zero and `relax` at the authored
   * end. The swimmer remains immersed without a rigid support. The duration
   * is fixed and skill, seed and tempo leave these events unchanged.
   *
   * @param context The swimmer and selected act, with its water and duration.
   * @returns The immersed motion on the `swim` family clock or findings from
   *   {@link AutoMovieMotionHumanWater.prepareImmersed} and its phase clock.
   * @mechanics delegated
   */
  export function immersed(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwimImmersed>,
  ): ReturnType<typeof swimmingImmersed> {
    return swimmingImmersed(context);
  }

  /** A butterfly bout at the measured V50 cadence. */
  export interface IButterfly {
    /** The world height of the water plane, in metres. */
    water: number;
    /** The number of whole cycles. */
    cycles: number;
  }

  /**
   * Perform whole bilateral butterfly cycles in place on a level water plane.
   *
   * Enter immersed with both hands free. Each cycle takes 60/53.3 s and
   * emits a stroke cue, four arm cues and four kick cues. The bout ends
   * immersed at `relax`, where a `swim` action can take over. Skill and seed
   * leave the V50 cadence fixed. A wall turn or two-hand finish needs its own
   * action.
   *
   * @param context The swimmer, water height in metres and whole cycle count.
   * @returns The surface stroke plan with numbered arm and kick cues or
   *   findings for a dry entry, a hand in use, a
   *   missing water plane, an inadmissible cycle count or an effective tempo
   *   outside [1, 1].
   * @see https://doi.org/10.1055/s-2005-865658 Chollet et al. (2006), Tables 1 to 3.
   * @mechanics delegated
   */
  export function butterfly(
    context: IAutoMovieMotionHumanActionContext<IButterfly>,
  ): ReturnType<typeof swimmingButterfly> {
    return swimmingButterfly(context);
  }
}
