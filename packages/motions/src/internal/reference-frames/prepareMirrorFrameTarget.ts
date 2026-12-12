import type { IAutoMovieMotionFrameTarget } from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";
import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Mirror the prepared base and plane without rebinding either reader per sample. */
export function prepareMirrorFrameTarget(
  target: Extract<IAutoMovieMotionFrameTarget, { type: "mirror" }>,
  of: EntityStage,
  plane: EntityStage,
): EntityStage {
  return (binding: IEntityBinding): IEntityReader => {
    const base: IEntityReader = of(binding);
    const glass: IEntityReader = plane(binding);
    return {
      ...(base.fixed === undefined || glass.fixed === undefined
        ? {}
        : { fixed: { ...target, of: base.fixed, plane: glass.fixed } }),
      shape: { ...target, of: base.shape, plane: glass.shape },
      at: (
        film: number,
        input?: HumanPostureAt,
      ): ReturnType<IEntityReader["at"]> => {
        const from: ReturnType<IEntityReader["at"]> = base.at(film, input);
        if (!from.success) return from;
        const reflecting: ReturnType<IEntityReader["at"]> = glass.at(film, input);
        if (!reflecting.success) return withContactWarnings(reflecting, from);
        return withContactWarnings({
          ...reflecting, value: { ...target, of: from.value, plane: reflecting.value },
        }, from);
      },
    };
  };
}
