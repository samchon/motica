import { AutoMovieEngineEntity } from "@automovie/engine";
import type {
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceState,
} from "@automovie/interface";

import type { track } from "./track";
import { createHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/**
 * Plan entities in order, each on its cue track with the readers of what it
 * reads: a person, or an entity planned before it.
 */
export function plan(
  entities: readonly IAutoMovieMotionHumanPerformanceState.IPlannedEntity[],
  order: readonly number[],
  tracks: ReturnType<typeof track>,
  people: readonly IAutoMovieMotionEntityReader[],
): void {
  const readers: Map<string, IAutoMovieMotionEntityReader> = new Map();
  for (const reader of people)
    if (!readers.has(reader.entity)) readers.set(reader.entity, reader);
  const byId: Map<string, IAutoMovieMotionHumanPerformanceState.IPlannedEntity> =
    new Map(
      entities.map(
        (
          other: IAutoMovieMotionHumanPerformanceState.IPlannedEntity,
        ): [string, IAutoMovieMotionHumanPerformanceState.IPlannedEntity] => [
          other.entity.id,
          other,
        ],
      ),
    );
  for (const index of order) {
    const planned: IAutoMovieMotionHumanPerformanceState.IPlannedEntity =
      entities[index]!;
    const entity: IAutoMovieMotionHumanPerformance.IEntity = planned.entity;
    const reads: readonly string[] = entity.reads ?? [];
    planned.reader = AutoMovieEngineEntity.prepareReader(
      entity.plan({
        cues: tracks.read(entity.id),
        entity: (id: string): IAutoMovieMotionEntityReader => {
          if (!reads.includes(id))
            throw createHumanMotionAbort({
              kind: "participant",
              axis: "reads",
              value: id,
              feasible: { kind: "alternatives", values: [...reads] },
              reason: `the entity "${entity.id}" reads "${id}" without declaring it`,
              fix: "declare every entity the plan reads in its reads",
            });
          const read: IAutoMovieMotionEntityReader | undefined = readers.get(id);
          if (read !== undefined) return read;
          return byId.get(id)!.reader!;
        },
      }),
    );
  }
}
