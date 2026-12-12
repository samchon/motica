import { AutoMovieEnginePhysicalProp } from "@automovie/engine";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { bindPropResult } from "./bindPropResult";

/**
 * Stage a released prop sliding along a plane with its orientation held.
 *
 * @see AutoMovieEnginePhysicalProp.slide
 */
export function slide<Link extends string>(
  props: AutoMovieMotionProp.IRootMotion<Link, AutoMovieEnginePhysicalProp.ISlide>,
): AutoMovieMotionProp.IRootResult<Link> {
  const slide: ReturnType<typeof AutoMovieEnginePhysicalProp.slide> =
    AutoMovieEnginePhysicalProp.slide(props.motion);
  const { entity, motion } = props;
  return bindPropResult(entity, "slide", slide, motion.start, {
    filmTime: motion.start, point: motion.from.position,
  }, motion.from);
}
