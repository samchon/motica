import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { wardrobeFinding } from "./wardrobeFinding";

/**
 * Admit a supported jacket close enough to the wearer's own collar.
 */
export function requireWardrobeSleeveMount(subject: string, distance: number): IAutoMovieResult<string, IAutoMovieMotionError, null> {
  if (distance > 0.12)
    return refuseHumanMotion(wardrobeFinding(
      "prop",
      subject,
      "the jacket must be seated on the performer before threading this sleeve",
    ));
  return { success: true, value: subject };
}
