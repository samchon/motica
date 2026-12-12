import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { skinnedArchetypePart } from "../model-assembly/skinnedArchetypePart";

/** Does this part display a skin without supplying its collision solid? */
export function displayQuadrupedFootingPart(
  part: IAutoMovieModelPart,
  cells?: AutoMovieArchetypeConvexCell.Table,
  ribcage?: string,
): boolean {
  return skinnedArchetypePart(part) ||
    (part.id === ribcage &&
      part.geometry.type === "mesh" &&
      cells?.has(part.id) !== true);
}
