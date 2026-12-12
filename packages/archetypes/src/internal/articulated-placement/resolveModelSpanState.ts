import type {
  IAutoMovieAffordance,
  IAutoMovieModelPart,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Resolve an authored span against the model's current parts and affordances. */
export function resolveModelSpanState(
  archetype: string,
  label: string,
  spans: readonly AutoMovieArchetypeSpan.ISpan[],
  parts: readonly IAutoMovieModelPart[],
  affordances: readonly IAutoMovieAffordance[],
  id: string,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeSpan.IState> {
  const found: AutoMovieArchetypeSpan.ISpan | undefined =
    spans.find((s: AutoMovieArchetypeSpan.ISpan): boolean => s.id === id);
  if (found === undefined)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: archetype,
      axis: "span",
      value: id,
      feasible: {
        kind: "alternatives",
        values: spans.map(
          (s: AutoMovieArchetypeSpan.ISpan): string => s.id,
        ),
      },
      reason: `${label} has no span "${id}"`,
      fix: "name one of the spans this archetype declares",
    });
  return AutoMovieArchetypeSpan.state(archetype, found, parts, affordances);
}
