import type {
  IAutoMovieAffordance,
  IAutoMovieModelPart,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { prepareResolveArchetypeSpanParts } from "./prepareResolveArchetypeSpanParts";
import { stateSpanArchetype } from "./stateSpanArchetype";

/** The parts with every span laid straight between its ends in a pose. */
export function laySpanArchetype(
  archetype: string,
  spans: readonly AutoMovieArchetypeSpan.ISpan[],
  parts: IAutoMovieModelPart[],
  affordances: readonly IAutoMovieAffordance[],
): AutoMovieArchetype.IAdmission<IAutoMovieModelPart[]> {
  if (spans.length === 0) return { success: true, value: parts };
  const plan = prepareResolveArchetypeSpanParts(archetype, spans, parts);
  if (!plan.success) return plan;
  const state = plan.value(parts, (span, current) =>
    stateSpanArchetype(archetype, span, current, affordances),
  );
  return state.success ? { success: true, value: state.value.parts } : state;
}
