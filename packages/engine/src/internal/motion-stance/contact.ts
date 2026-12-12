import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionFoothold } from "../../motion/AutoMovieEngineMotionFoothold";
import type { IContact } from "./IContact";

/** Return the accepted position and normal that stride reads. */
export function contact(
  foothold: AutoMovieEngineMotionFoothold.IFoothold,
): IAutoMovieResult.ISuccess<IContact, never> {
  return {
    success: true,
    value: { position: foothold.position, normal: foothold.normal },
  };
}
