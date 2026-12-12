import { AutoMovieEnginePhysicalProp } from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionProp,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { bindPropResult } from "./bindPropResult";

/**
 * Stage a rolling ball, barrel or wheel over its declared support.
 *
 * @see AutoMovieEnginePhysicalProp.roll
 */
export function roll<Link extends string>(
  props: AutoMovieMotionProp.IRootMotion<Link, AutoMovieEnginePhysicalProp.IRoll>,
): IAutoMovieResult<
  IAutoMovieMotionEntityPlan<Link> | null,
  IAutoMovieMotionProp.IError<AutoMovieEnginePhysicalProp.RefusalKind> | IAutoMovieTrajectoryIntegrationError
> {
  const roll: ReturnType<typeof AutoMovieEnginePhysicalProp.roll> =
    AutoMovieEnginePhysicalProp.roll(props.motion);
  const { entity, motion } = props;
  return bindPropResult(entity, "roll", roll, motion.start, {
    filmTime: motion.start, point: motion.from.position,
  }, motion.from);
}
