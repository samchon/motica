import type { IAutoMovieAffordance, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type {
  ILieOnSurfaceSiteReader,
} from "./lie-on-surface-site/ILieOnSurfaceSiteReader";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A named affordance of a kind on the prop, or a refusal.
 */
export function lieOnSurfaceSite(
  reader: ILieOnSurfaceSiteReader,
  id: string,
  kind: IAutoMovieAffordance["kind"],
  filmTime?: number,
): IAutoMovieResult<IAutoMovieAffordance, IAutoMovieMotionError, null> {
  const found: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    (a: IAutoMovieAffordance): boolean => a.id === id && a.kind === kind,
  );
  if (found === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: kind === "seat" ? "edge" : "surface",
      value: id,
      reason: `the prop declares no ${kind} named ${id}`,
      fix:
        kind === "seat"
          ? "name the bed's leftSide or rightSide edge"
          : "name the bed's lying surface",
    }, filmTime);
  return { success: true, value: found };
}
