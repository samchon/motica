import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "./createArchetypeError";
import { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import { createCanoeArchetype } from "../watercraft-geometry/createCanoeArchetype";
import { createPullingBoatArchetype } from "../watercraft-geometry/createPullingBoatArchetype";
import { createRowboatArchetype } from "../watercraft-geometry/createRowboatArchetype";
import { refusedArchetypeConstruction } from "./refusedArchetypeConstruction";

/** Build the selected open boat and its named contacts. */
export function createBoatArchetype(
  params: AutoMovieArchetypeBoat.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBoat.Affordance,
  AutoMovieArchetypeBoat.Dimension
> {
  const kind: AutoMovieArchetypeBoat.Kind = params.kind;
  switch (kind) {
    case "rowboat":
      return createRowboatArchetype(params, seed);
    case "canoe":
      return createCanoeArchetype(params, seed);
    case "launch": {
      // The saved launch has always been a band-drawn hull.
      const { model: _model, ...rest } = params;
      return createPullingBoatArchetype(rest, seed);
    }
  }
  return refusedArchetypeConstruction([createArchetypeError({
    kind: "parameter",
    archetype: "boat",
    axis: "kind",
    value: kind,
    feasible: { kind: "alternatives", values: AutoMovieArchetypeBoat.KINDS },
    reason: "the boat family has no such kind",
    fix: "select a documented open boat kind",
  })]);
}
