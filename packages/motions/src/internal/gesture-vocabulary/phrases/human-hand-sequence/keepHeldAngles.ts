import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type { AutoMovieHumanoidBone, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { ZERO } from "../../../reference-frames/ZERO";
import type { Angles } from "./Angles";
import type { IBoundContact } from "./IBoundContact";
import { sameAngles } from "./sameAngles";

/** A hold cannot end at another pose without an intervening release interval. */
export function keepHeldAngles(
  contacts: readonly IBoundContact[],
  before: Angles,
  after: Angles,
  filmTime: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  for (const contact of contacts)
    if (
      contact.digit.bones.some((bone: AutoMovieHumanoidBone): boolean => {
        const slot: number = AutoMovieEngineBoneIndex[bone];
        return !sameAngles(before[slot] ?? ZERO, after[slot] ?? ZERO);
      })
    )
      return refuseHumanMotion({
        kind: "reach",
        axis: contact.axis,
        value: contact.authored.digit,
        reason: "the next key moves the digit before this contact can release",
        fix: "set hold false or give the digit a key where it can release before moving",
      }, filmTime);
  return { success: true, value: undefined };
}
