import type { IAutoMovieEntity, IAutoMovieModel, IAutoMovieMotionPose } from "@automovie/interface";

import { ORIGIN_RIGID_TRANSFORM } from "./ORIGIN_RIGID_TRANSFORM";
import { prepareEntityDrawFromLinks } from "./prepareEntityDrawFromLinks";

/** Prepare the pose reader that projects each resolved model-local link. */
export function prepareEntityDraw<Link extends string, Site extends string>(
  model: IAutoMovieModel,
  prepared: IAutoMovieEntity.IPrepared<Link, Site>,
): (pose: IAutoMovieMotionPose<Link>) => IAutoMovieModel {
  const rest = prepared.pose({
    root: ORIGIN_RIGID_TRANSFORM,
    links: {},
    travels: {},
  });
  const draw = prepareEntityDrawFromLinks(model, prepared.entity, rest.links);
  return (pose: IAutoMovieMotionPose<Link>): IAutoMovieModel =>
    draw(prepared.pose({
      root: ORIGIN_RIGID_TRANSFORM,
      links: pose.links,
      travels: pose.travels,
    }).links);
}
