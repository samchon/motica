import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import { createHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";


/**
 * The entities in plan order, by their places in the performance's list: each
 * after every entity it reads.
 */
export function ordered(
  input: {
    performers: readonly Pick<IAutoMovieMotionHumanPerformer, "subject">[];
    props?: readonly Pick<IAutoMovieMotionHumanProp, "subject">[];
  },
  entities: readonly Pick<IAutoMovieMotionHumanPerformance.IEntity, "id" | "reads">[],
): readonly number[] {
  const placed: ReadonlySet<string> = new Set(
    input.performers.map(
      (p: Pick<IAutoMovieMotionHumanPerformer, "subject">): string => p.subject,
    ),
  );
  const performers: readonly string[] = [...placed];
  const taken: ReadonlySet<string> = new Set([
    ...performers,
    ...(input.props ?? []).map(
      (p: Pick<IAutoMovieMotionHumanProp, "subject">): string => p.subject,
    ),
  ]);
  const seen: Set<string> = new Set();
  const ids: readonly string[] = entities.map(
    ({ id }: Pick<IAutoMovieMotionHumanPerformance.IEntity, "id" | "reads">): string => id,
  );
  entities.forEach(
    (entity: Pick<IAutoMovieMotionHumanPerformance.IEntity, "id" | "reads">, i: number): void => {
      if (seen.has(entity.id) || taken.has(entity.id))
        throw createHumanMotionAbort({
          kind: "parameter",
          axis: `entities[${i}].id`,
          value: entity.id,
          reason: `"${entity.id}" already names a performer, a prop or an earlier entity`,
          fix: "give each entity an id no performer, prop or other entity takes",
        });
      seen.add(entity.id);
    },
  );
  entities.forEach(
    (entity: Pick<IAutoMovieMotionHumanPerformance.IEntity, "id" | "reads">, i: number): void => {
      for (const read of entity.reads ?? []) {
        if (placed.has(read)) continue;
        if (!seen.has(read))
          throw createHumanMotionAbort({
            kind: "participant",
            axis: `entities[${i}].reads`,
            value: read,
            feasible: {
              kind: "alternatives",
              values: [...ids, ...performers],
            },
            reason: `the entity "${entity.id}" reads "${read}", which the performance neither plans nor places`,
            fix: "read only entities the performance plans or performers it places",
          });
      }
    },
  );
  // Kahn's order, ties broken by input order, so it is deterministic.
  const left: number[] = entities.map(
    (e: Pick<IAutoMovieMotionHumanPerformance.IEntity, "id" | "reads">): number =>
      (e.reads ?? []).filter((r: string): boolean => !placed.has(r))
        .length,
  );
  const result: number[] = [];
  const done: boolean[] = entities.map((): boolean => false);
  while (result.length < entities.length) {
    const next: number = left.findIndex(
      (count: number, i: number): boolean =>
        count === 0 && !done[i],
    );
    if (next === -1)
      throw createHumanMotionAbort({
        kind: "participant",
        axis: "reads",
        value: ids.filter(
          (_id: string, i: number): boolean => !done[i],
        ),
        reason: "the entities read one another in a cycle",
        fix: "break the cycle so one entity's plan reads none of the others",
      });
    result.push(next);
    done[next] = true;
    entities.forEach(
      (e: Pick<IAutoMovieMotionHumanPerformance.IEntity, "id" | "reads">, i: number): void => {
        if ((e.reads ?? []).includes(ids[next]!)) --left[i]!;
      },
    );
  }
  return result;
}
