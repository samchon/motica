import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSurfacePatch,
} from "@automovie/interface";

import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Project the prepared shape or aim, with a second target only for a nearest point. */
export function prepareSurfacePatchFrameTarget(
  placement: Extract<IAutoMovieMotionFrameTarget, { type: "surfacePatch" }>["placement"],
  of: EntityStage,
  toward: EntityStage | undefined,
): EntityStage {
  function patch(
    base: IAutoMovieMotionFrameTarget.IEntity,
    point: IAutoMovieMotionFrameTarget.IEntity | undefined,
  ): IAutoMovieMotionFrameTargetSurfacePatch<IAutoMovieMotionFrameTarget.IEntity> {
    return {
      type: "surfacePatch",
      of: base,
      placement:
        placement.type === "offset"
          ? placement
          : { ...placement, toward: point! },
    };
  }
  return (binding: IEntityBinding): IEntityReader => {
    const base: IEntityReader = of(binding);
    const point: IEntityReader | undefined = toward?.(binding);
    return {
      ...(base.fixed === undefined ||
      (point !== undefined && point.fixed === undefined)
        ? {}
        : { fixed: patch(base.fixed, point?.fixed) }),
      shape: patch(base.shape, point?.shape),
      at: (film, input): ReturnType<IEntityReader["at"]> => {
        const entity: ReturnType<IEntityReader["at"]> = base.at(film, input);
        if (!entity.success) return entity;
        const aim: ReturnType<IEntityReader["at"]> | undefined = point?.at(film, input);
        if (aim !== undefined && !aim.success) return withContactWarnings(aim, entity);
        return withContactWarnings({ success: true, value: patch(entity.value, aim?.value) }, entity, aim);
      },
    };
  };
}
