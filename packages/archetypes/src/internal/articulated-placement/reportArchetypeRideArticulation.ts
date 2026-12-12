import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";

/** Keep the displayed model and the findings from its independent pose layers. */
export function reportArchetypeRideArticulation<Id extends string, D extends string>(
  base: AutoMovieArchetypeRide.ISample<Id, D>,
  shown: AutoMovieArchetype<Id, D>,
  errors: readonly IAutoMovieArchetypeError[] = [],
): AutoMovieArchetypeRide.ISample<Id, D> {
  const source: AutoMovieArchetypeRide.ISample<Id, D>["articulation"] = base.articulation;
  if (source?.success === false || errors.length !== 0)
    return {
      ...base,
      archetype: shown,
      articulation: {
        success: false,
        value: source?.success === false && source.value === null ? null : shown,
        errors: [...(source?.success === false ? source.errors : []), ...errors],
        ...(source?.warnings === undefined ? {} : { warnings: source.warnings }),
      },
    };
  return source === undefined
    ? { ...base, archetype: shown }
    : { ...base, archetype: shown, articulation: { ...source, value: shown } };
}
