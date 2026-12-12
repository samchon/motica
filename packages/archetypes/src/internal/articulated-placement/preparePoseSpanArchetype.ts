import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { poseArchetypeSpanGrips } from "./poseArchetypeSpanGrips";
import { prepareResolveArchetypeSpanParts } from "./prepareResolveArchetypeSpanParts";
import { stateSpanArchetype } from "./stateSpanArchetype";

/** Prepare the fixed line attachment order for the same model's poses. */
export function preparePoseSpanArchetype(
  archetype: string,
  spans: readonly AutoMovieArchetypeSpan.ISpan[],
  rest: readonly IAutoMovieModelPart[],
): AutoMovieArchetypeSpan.Pose {
  if (spans.length === 0)
    return (parts, affordances) => ({ success: true, value: { parts, affordances } });
  const plan = prepareResolveArchetypeSpanParts(archetype, spans, rest);
  if (!plan.success) return () => plan;
  const resolve = plan.value;
  return (parts, affordances) => {
    const resolved = resolve(parts, (span, current) =>
      stateSpanArchetype(archetype, span, current, affordances),
    );
    if (!resolved.success) return resolved;
    const posed = poseArchetypeSpanGrips(archetype, spans, resolved.value.states, affordances);
    if (!posed.success) return posed;
    return { success: true, value: { parts: resolved.value.parts, affordances: posed.value } };
  };
}
