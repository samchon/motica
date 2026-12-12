import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMartialArt,
} from "@automovie/interface";

import { template as prepareMartialArt } from "../internal/martial-forms/martial-art/template";

/**
 * Martial-art action templates: the solo forms and screen resets a performer
 * runs from a quiet standing pose. Each prepares its motion once as data.
 */
export namespace AutoMovieMotionHumanMartialArt {
  /**
   * A martial-art technique (`IAutoMovieMotionHumanMartialArt.IParams`): the
   * karate horse stance (`horseStance`), alternating straight punches from it
   * (`chokuZuki`), the tai chi push in a bow stance (`taiChiPush`), the karate
   * front stance (`frontStance`), a linked stance phrase
   * (`karateStanceTransfer`, `taiChiTransfer`) or an unpartnered screen reset
   * (`taekwondoStanceReset`, `muayThaiStanceReset`, `capoeiraGinga`,
   * `sumoShiko`, `wingChunStance`).
   *
   * The horse stance steps the left foot out until the feet stand two
   * shoulder widths apart and sinks the hips a fifth of the thigh, holds
   * `hold` seconds, and steps back. In the choku-zuki each fist leaves its
   * waist-high chamber outside the live shoulder, palm up, and reaches the
   * midline at chest height palm down, the elbow tucked, while the other fist
   * returns to its chamber; each punch extends in 0.2 s and stays 0.2 s,
   * inside the 400 ms a choku-zuki takes (VencesBrito et al. 2011). The tai
   * chi push steps the lead foot ahead over 3.3 s, pushes the palms to an
   * arm's reach over 3 s as the weight shifts forward, shifts back over 3 s
   * and returns over 3.3 s, staging the slow, continuous form of tai chi (Wu
   * and Hitt 2005). The front stance steps the `lead` foot ahead and stands
   * the hips forward between the feet, sunk until both legs reach them, the
   * fists chambered at the hips, holds `hold` seconds and steps back. The
   * linked phrases and resets carry their style's guard through two planted
   * weight shifts and return to the entry.
   *
   * Each arm is one keyed reach (`AutoMovieMotionHumanReach.arm`): it leaves
   * the hanging rest at the start, reaches each place of the form as the
   * stance stands its shoulder there, and is back at rest by the end.
   *
   * Skill and seed vary each form's depth, timing and size within the
   * measured ranges, and each draw is reported in the plan's `variations`.
   *
   * Events: `ready` (the stance or form is set) and `relax` (the return
   * starts). A stand or another martialArt may cut in from `relax`.
   *
   * @param context The occurrence, with the kind, count, hold and lead bound.
   * @returns The prepared technique, count or hold findings, and any
   *   reach findings from placing the arms over the stance.
   * @mechanics local the forms' keyed timing and size draws, their authored
   *   pelvis paths and the arm places the keyed reaches take
   *   (`martial-art/plan`, `MartialArtStancePhrase`)
   */
  export function martialArt(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanMartialArt.IParams>,
  ): ReturnType<typeof prepareMartialArt> {
    return prepareMartialArt(context);
  }
}
