import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanHandling } from "../../../handling/AutoMovieMotionHumanHandling";
import { HUMAN_FIREARM_DRAW } from "./presets/HUMAN_FIREARM_DRAW";

/**
 * Draw: take the holstered firearm by its grip, the bore continuing the
 * forearm, and lift it clear. The composition gives the firearm (`prop`).
 */
export function humanWeaponFirearmDraw(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["weaponFirearm"]["draw"]
  >,
): ReturnType<typeof AutoMovieMotionHumanHandling.pickUp> {
  return AutoMovieMotionHumanHandling.pickUp({
    ...context,
    params: { ...context.params, ...HUMAN_FIREARM_DRAW },
  });
}
