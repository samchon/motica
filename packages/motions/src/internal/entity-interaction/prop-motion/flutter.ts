import { AutoMovieEnginePhysicalProp } from "@automovie/engine";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { bindPropResult } from "./bindPropResult";

/**
 * Stage a leaf, card or sheet of paper falling from a release frame.
 *
 * @see AutoMovieEnginePhysicalProp.flutter
 */
export function flutter<Link extends string>(
  props: AutoMovieMotionProp.IRootMotion<Link, AutoMovieEnginePhysicalProp.IFlutter>,
): AutoMovieMotionProp.IRootResult<Link> {
  const fall: ReturnType<typeof AutoMovieEnginePhysicalProp.flutter> =
    AutoMovieEnginePhysicalProp.flutter(props.motion);
  const { entity, motion } = props;
  return bindPropResult(entity, "flutter", fall, motion.start, {
    filmTime: motion.start, point: motion.from.position,
  }, motion.from);
}
