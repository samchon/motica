import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeStationery } from "../../props/AutoMovieArchetypeStationery";
import { STATIONERY_PRODUCERS } from "./STATIONERY_PRODUCERS";
import { STATIONERY_PRODUCER_VARIANTS } from "./STATIONERY_PRODUCER_VARIANTS";
import { createPaperArchetype } from "./createPaperArchetype";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Build a saved book, sheet, pen, clipboard or folded map. */
export function createStationeryArchetype(
  params: AutoMovieArchetypeStationery.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStationery.Affordance,
  AutoMovieArchetypeStationery.Dimension
> {
  const kind: AutoMovieArchetypeStationery.Kind = params.kind;
  if (kind !== "paper" && kind !== "map" && !Object.hasOwn(STATIONERY_PRODUCERS, kind))
    return refuseArchetypeVariant("stationery", "kind", kind, { ...STATIONERY_PRODUCERS, ...STATIONERY_PRODUCER_VARIANTS });
  if (kind === "paper" || kind === "map")
    return createPaperArchetype(
      { ...params, format: STATIONERY_PRODUCER_VARIANTS[kind] },
      seed,
    );

  // The saved input spans every variant. The selected producer checks its original recipe.
  return STATIONERY_PRODUCERS[kind](params, seed);
}
