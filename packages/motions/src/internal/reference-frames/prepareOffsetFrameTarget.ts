import type { IAutoMovieMotionFrameTarget } from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";
import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";

/** Apply an authored rigid offset to the fixed, shaped and timed forms of its base. */
export function prepareOffsetFrameTarget(
  target: Extract<IAutoMovieMotionFrameTarget, { type: "offset" }>,
  of: EntityStage,
): EntityStage {
  return (binding: IEntityBinding): IEntityReader => {
    const base: IEntityReader = of(binding);
    return {
      ...(base.fixed === undefined
        ? {}
        : { fixed: { ...target, of: base.fixed } }),
      shape: { ...target, of: base.shape },
      at: (
        film: number,
        input?: HumanPostureAt,
      ): ReturnType<IEntityReader["at"]> => {
        const from: ReturnType<IEntityReader["at"]> = base.at(film, input);
        return from.success ? { ...from, value: { ...target, of: from.value } } : from;
      },
    };
  };
}
