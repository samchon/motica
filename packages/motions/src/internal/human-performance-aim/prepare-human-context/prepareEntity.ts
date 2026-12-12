import type {
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPlaying,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { prepareHumanFrameScope } from "../../reference-frames/prepareHumanFrameScope";
import { createHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/**
 * A planned entity's own reader, which the playing must declare it reads; any
 * other entity as the engine's frame reader takes it.
 */
export function prepareEntity(
  self: IHumanPerformanceState,
  playing: IAutoMovieMotionHumanPlaying,
  context: IAutoMovieMotionHumanActionContext,
): (id: string) => IAutoMovieMotionEntityReader {
  const scope: IAutoMovieMotionEntityReader.IScope =
    prepareHumanFrameScope(context)();
  return (id: string): IAutoMovieMotionEntityReader => {
    const planned: IAutoMovieMotionEntityReader | undefined =
      self.entities.find(
        (
          each: IAutoMovieMotionHumanPerformanceState.IPlannedEntity,
        ): boolean => each.entity.id === id,
      )?.reader;
    if (planned === undefined) return scope.reader(id);
    if (playing.reads !== undefined && !playing.reads.includes(id))
      throw createHumanMotionAbort({
        kind: "participant",
        axis: "reads",
        value: id,
        feasible: { kind: "alternatives", values: [...playing.reads] },
        reason: `the template reads the entity "${id}" without declaring it`,
        fix: "name the entity in the playing's reads, so the performance plans it first",
      });
    return planned;
  };
}
