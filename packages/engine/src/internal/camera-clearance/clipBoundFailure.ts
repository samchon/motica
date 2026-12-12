import type { IAutoMovieClip, IAutoMovieConstraintError } from "@automovie/interface";

import { clearanceFinding } from "./clearanceFinding";
import { clipLoopIsClosed } from "./clipLoopIsClosed";

/**
 * Refuse a clip whose interpolation or loop seam escapes its endpoint bound.
 */
export function clipBoundFailure(
  clip: IAutoMovieClip,
  path: string,
  rotationMatters: boolean,
  seam: string,
): IAutoMovieConstraintError | null {
  const cubic = clip.tracks.findIndex((track) => track.interpolation === "cubicspline");
  if (cubic >= 0)
    return clearanceFinding(
      "type",
      `${path}.tracks[${cubic}].interpolation`,
      "cubicspline",
      `camera clearance cannot conservatively bound clip "${clip.id}" with cubicspline interpolation; use linear or step interpolation`,
      "Use linear or step interpolation for this track",
    );
  if (!clipLoopIsClosed(clip, rotationMatters))
    return clearanceFinding(
      "coverage",
      `${path}.loop`,
      clip.loop,
      `camera clearance cannot conservatively bound clip "${clip.id}" across an open loop seam; close ${seam}`,
      `Close ${seam} at the loop seam`,
    );
  return null;
}
