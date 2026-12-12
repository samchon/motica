import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanHandling } from "../../../handling/AutoMovieMotionHumanHandling";

/**
 * Holster: put the firearm back where the composition says its holster holds
 * it (`prop` and `at`).
 */
export function humanWeaponFirearmHolster(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["weaponFirearm"]["holster"]
  >,
): ReturnType<typeof AutoMovieMotionHumanHandling.putDown> {
  return AutoMovieMotionHumanHandling.putDown(context);
}
