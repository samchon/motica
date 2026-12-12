import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * The refusal of a canine attention layer's animal or cue.
 */
export function refuseCanineAttentionArchetype(
  dog: AutoMovieArchetype<string, string>,
  axis: string,
  value: string | number,
  fix: string,
): ReturnType<typeof refuseArchetypeOperation> {
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype: dog.archetype,
    axis,
    value,
    feasible: null,
    reason: `canine attention cannot use this ${axis}`,
    fix,
  });
}
