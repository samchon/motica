import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyStrip,
} from "@automovie/interface";

import { humanSeamArc } from "../../seam/seam/humanSeamArc";

/** Read an arclength jet in the strip's world frame. */
export function humanBodyStripArc(
  first: AutoMovieVector3Tuple,
  second: AutoMovieVector3Tuple,
): IAutoMovieHumanBodyStrip.IAcross {
  const [tangent, curvature] = humanSeamArc(first, second);
  return {
    tangent: [tangent[0]!, tangent[1]!, tangent[2]!],
    curvature: [curvature[0]!, curvature[1]!, curvature[2]!],
  };
}
