import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { wardrobeFinding } from "./wardrobeFinding";

/**
 * Local affordance lookup with an actionable finding for absent or
 * incompatible sockets.
 */
export function readWardrobeAffordance(
  prop: IAutoMovieMotionHumanPropReader["prop"],
  id: string,
  kind?: IAutoMovieAffordance["kind"],
): IAutoMovieResult<IAutoMovieAffordance, IAutoMovieMotionError, null> {
  const found: IAutoMovieAffordance | undefined = prop.affordances?.find(
    (point: IAutoMovieAffordance): boolean =>
      point.id === id && (kind === undefined || point.kind === kind),
  );
  if (found === undefined)
    return refuseHumanMotion(wardrobeFinding(
      "opening",
      id,
      "the wearable does not declare a compatible contact",
    ));
  return { success: true, value: found };
}
