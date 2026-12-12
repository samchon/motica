import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceState,
} from "@automovie/interface";
import { createHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";


/**
 * The entities unplanned. One that a performer leads stands in as a reader that
 * refuses, while the people are placed, since a person cannot read an entity
 * planned after the people.
 */
export function pending(
  entities: readonly IAutoMovieMotionHumanPerformance.IEntity[],
  led: readonly boolean[],
): IAutoMovieMotionHumanPerformanceState.IPlannedEntity[] {
  return entities.map(
    (
      entity: IAutoMovieMotionHumanPerformance.IEntity,
      i: number,
    ): IAutoMovieMotionHumanPerformanceState.IPlannedEntity => {
      if (!led[i]!) return { entity, reader: undefined };
      const refuse: () => never = (): never => {
        throw createHumanMotionAbort({
          kind: "participant",
          axis: "reads",
          value: entity.id,
          reason: `the entity "${entity.id}" is led by a performer, so it is planned after the people and no person may read it`,
          fix: "read the leading performer instead, or give the entity a plan that reads no performer",
        });
      };
      return {
        entity,
        reader: {
          entity: entity.id,
          root: refuse,
          link: refuse,
          site: refuse,
          segment: refuse,
          rate: refuse,
          cycle: refuse,
          instant: refuse,
          claims: refuse,
          restsThrough: refuse,
        },
      };
    },
  );
}
