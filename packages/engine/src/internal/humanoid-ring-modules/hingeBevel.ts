import type { IAutoMovieVector3 } from "@automovie/interface";

import { add, scale } from "../vectors/vector3";
import type { ISection } from "./ISection";
import { section } from "./section";

/** Close a hinge end at the 45-degree section of its shared sphere. */
export function hingeBevel(
  hinge: IAutoMovieVector3,
  unitAxis: IAutoMovieVector3,
  radius: number,
  direction: -1 | 1,
): ISection {
  const halfWidth: number = radius * Math.SQRT1_2;
  return section(
    add(hinge, scale(unitAxis, direction * halfWidth)),
    halfWidth,
    halfWidth,
  );
}
