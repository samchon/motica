import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanColliders,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanCollidersCast } from "../collider-distance/prepareHumanCollidersCast";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { POINT_LINK_OUTSIDE } from "./POINT_LINK_OUTSIDE";

/**
 * A terminal link's tip in its own frame: where a ray along the link's own
 * direction from its parent (its rest offset) meets the far end of its
 * colliders.
 */
export function pointLinkTip(
  cast: ReturnType<ReturnType<typeof prepareHumanCollidersCast>>,
  link: AutoMovieHumanoidBone,
  rest: IAutoMovieVector3,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const along: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(rest);
  const hit: IAutoMovieMotionHumanColliders.IHit | undefined = cast(
    AutoMovieEngineVector3.scale(along, POINT_LINK_OUTSIDE),
    AutoMovieEngineVector3.scale(along, -1),
    POINT_LINK_OUTSIDE,
  );
  if (hit === undefined)
    return refuseHumanMotion({
      kind: "base",
      axis: "target.link",
      value: link,
      reason: `The ${link} has no colliders to end at`,
      fix: "choose a terminal link with a collider along its rest axis",
    });
  return { success: true, value: hit.point };
}
