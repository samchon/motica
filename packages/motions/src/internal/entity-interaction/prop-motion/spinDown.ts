import { AutoMovieEnginePhysicalProp } from "@automovie/engine";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { bindPropResult } from "./bindPropResult";

/**
 * Stage a coin or disc precessing on its rim.
 *
 * @see AutoMovieEnginePhysicalProp.spinDown
 */
export function spinDown<Link extends string>(
  props: AutoMovieMotionProp.IRootMotion<Link, AutoMovieEnginePhysicalProp.ISpinDown>,
): AutoMovieMotionProp.IRootResult<Link> {
  const spin: ReturnType<typeof AutoMovieEnginePhysicalProp.spinDown> =
    AutoMovieEnginePhysicalProp.spinDown(props.motion);
  const { entity, motion } = props;
  return bindPropResult(entity, "spinDown", spin, motion.start, {
    filmTime: motion.start, point: motion.point,
  });
}
