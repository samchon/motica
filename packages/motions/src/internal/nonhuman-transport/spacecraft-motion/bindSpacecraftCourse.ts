import type { IAutoMovieEngineKernelError, IAutoMovieEngineMotionPlan, AutoMovieEngineMotionOrbit } from "@automovie/engine";
import type { IAutoMovieEntity, IAutoMovieErrorLocation, IAutoMovieMotionEntityPlan, IAutoMovieQuaternion, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieMotionSpacecraft } from "../../../entity/AutoMovieMotionSpacecraft";
import { bindEntityRootMotion } from "../bindEntityRootMotion";
import { holdEntityPlan } from "../holdEntityPlan";

/** Bind the original plan or retain the available entry without changing admission. */
export function bindSpacecraftCourse<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  motion: IAutoMovieResult<
    IAutoMovieEngineMotionPlan,
    IAutoMovieEngineKernelError<AutoMovieEngineMotionOrbit.RefusalKind>,
    null
  >,
  entry?: IAutoMovieErrorLocation,
  rotation?: () => IAutoMovieQuaternion,
): AutoMovieMotionSpacecraft.IResult<Link> {
  const value: IAutoMovieMotionEntityPlan<Link> | null =
    motion.value !== null ? bindEntityRootMotion(entity, motion.value).value
      : entry?.point !== undefined && entry.filmTime !== undefined && rotation !== undefined
      ? holdEntityPlan(entity, { position: entry.point, rotation: rotation() }, entry.filmTime)
      : null;
  if (motion.success) return { ...motion, value };
  return {
    ...motion, value,
    errors: motion.errors.map((error) => ({
      ...error, location: { subject: entity.id, ...entry, ...error.location },
    })),
  };
}
