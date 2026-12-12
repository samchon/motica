import type { IAutoMovieMotionFrameTarget } from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";
import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Turn the base using the two bound direction readers at the same film second. */
export function prepareTurnFrameTarget(
  target: Extract<IAutoMovieMotionFrameTarget, { type: "turn" }>,
  of: EntityStage,
  from: EntityStage,
  to: EntityStage,
): EntityStage {
  return (binding: IEntityBinding): IEntityReader => {
    const base: IEntityReader = of(binding);
    const tail: IEntityReader = from(binding);
    const head: IEntityReader = to(binding);
    return {
      ...(base.fixed === undefined ||
      tail.fixed === undefined ||
      head.fixed === undefined
        ? {}
        : {
            fixed: {
              ...target,
              of: base.fixed,
              from: tail.fixed,
              to: head.fixed,
            },
          }),
      shape: {
        ...target,
        of: base.shape,
        from: tail.shape,
        to: head.shape,
      },
      at: (
        film: number,
        input?: HumanPostureAt,
      ): ReturnType<IEntityReader["at"]> => {
        const entity: ReturnType<IEntityReader["at"]> = base.at(film, input);
        if (!entity.success) return entity;
        const start: ReturnType<IEntityReader["at"]> = tail.at(film, input);
        if (!start.success) return withContactWarnings(start, entity);
        const end: ReturnType<IEntityReader["at"]> = head.at(film, input);
        if (!end.success) return withContactWarnings(end, entity, start);
        return withContactWarnings({
          ...end, value: { ...target, of: entity.value, from: start.value, to: end.value },
        }, entity, start);
      },
    };
  };
}
