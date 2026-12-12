import { AutoMovieEngineAffordanceArticulation } from "@automovie/engine";
import type { IAutoMovieAffordance } from "@automovie/interface";

import type { Prop } from "../Prop";
import { groupDisplayRows } from "../groupDisplayRows";

/** Project a prop's driven travel onto its declared affordance degrees. */
export function prepareDisplayTravel(
  state: Prop,
): (travel: Readonly<Record<string, number>> | undefined) => readonly number[] {
  const affordances: readonly IAutoMovieAffordance[] =
    state.prop.affordances ?? [];
  const writers = state.writers();
  const degrees = affordances.filter(
    (site) =>
      site.follows === undefined &&
      AutoMovieEngineAffordanceArticulation.KINDS.includes(site.kind),
  );
  const reads = degrees.map(({ id }) => {
    const followers = groupDisplayRows(
      writers.filter(
        (writer) => writer.leader === id && writer.articulation !== id,
      ),
      (writer) => writer.articulation,
    ).map(({ rows }) => {
      const key: string = rows[0]!.articulation;
      return {
        key,
        project: AutoMovieEngineAffordanceArticulation.prepareInput(
          affordances,
          key,
        ),
      };
    });
    return (travel: Readonly<Record<string, number>>): number => {
      const direct: number | undefined = travel[id];
      if (direct !== undefined) return direct;
      for (const { key, project } of followers) {
        const written: number | undefined = travel[key];
        if (written === undefined) continue;
        const result = project(written);
        if (!result.success)
          throw new Error(
            `The settled articulation ${key} cannot supply ${id}`,
          );
        return result.value.travel;
      }
      return 0;
    };
  });
  return (travel) => reads.map((read) => read(travel ?? {}));
}
