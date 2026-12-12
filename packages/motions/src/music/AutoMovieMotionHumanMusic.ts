import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBowViolinParams,
  IAutoMovieMotionHumanConduct,
} from "@automovie/interface";

import {
  prepareHumanBowViolin,
} from "../internal/bowed-string-motion/prepareHumanBowViolin";
import { prepareHumanConduct } from "../internal/conducting/prepareHumanConduct";

/** Conducting and bowed-string action templates. */
export namespace AutoMovieMotionHumanMusic {
  /**
   * Conduct with a held baton.
   *
   * The `tip` crosses each beat in the frontal plane and rebounds halfway
   * between beats. The figure follows Rudolf, The Grammar of Conducting, 3rd ed.
   * (1995), with provisional dimensions.
   *
   * A locked track supplies every beat, leaves a positive opening and times
   * recovery by its final interval. At fixed tempo, opening and recovery each
   * take one beat. The decisive cue `strokeStart` names the first ictus and
   * `strokeEnd` names the last. Ictuses emit `beat.1` onward.
   * Recovery returns the tip to entry. Cuts from `strokeEnd` keep the grip.
   *
   * @param context The held baton with its `tip` site, meter and music cues.
   * @returns The figure, with the first ictus decisive, or its preparation
   *   findings for an unavailable grip or tip,
   *   a nonpositive opening, an invalid clock, or an unreachable trace key.
   * @mechanics delegated
   */
  export function conduct(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConduct.IParams>,
  ): ReturnType<typeof prepareHumanConduct> {
    return prepareHumanConduct(context);
  }

  /**
   * Draw one right-handed open-string stroke.
   *
   * Use the archetype's outer-string bar and a `hairFrog` frame with +Z
   * toward `hairTip` and +Y out from the hair. The line across the string
   * follows Schoonderwaldt (2010) near the bridge. The provisional down-bow
   * range is 18% to 42% of the hair length. An up-bow reverses it.
   * Tilt and clearances are provisional.
   *
   * The score fixes the interval from the decisive `contact` cue to `lift`.
   * Skill varies lift clearance time. The right hand keeps the bow.
   *
   * @param context The entered grip, fixed violin, selected outer string
   *   and stroke direction and duration.
   * @returns The prepared reach, stroke and lift or the available prefix and its findings.
   * Reports the wrong grip, a missing
   *   fixture, string or hair site, degenerate lengths, a nonpositive
   *   stroke or arm goals the performer cannot reach.
   * @see https://doi.org/10.3813/AAA.918314
   * @mechanics delegated
   */
  export function bowViolin(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBowViolinParams>,
  ): ReturnType<typeof prepareHumanBowViolin> {
    return prepareHumanBowViolin(context);
  }
}
