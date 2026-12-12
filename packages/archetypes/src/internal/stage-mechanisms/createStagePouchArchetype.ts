import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStagePouch } from "../../weapons/AutoMovieArchetypeStagePouch";
import { buildStageCarrierConstruction } from "../stage-prop-geometry/buildStageCarrierConstruction";
import { facingWearerStageCarrierConstruction } from "../stage-prop-geometry/facingWearerStageCarrierConstruction";
import { layCartridgeBox } from "./layCartridgeBox";

/** Worn stage pouch. */
export function createStagePouchArchetype(
  params: AutoMovieArchetypeStagePouch.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStagePouch.Affordance,
  AutoMovieArchetypeStagePouch.Dimension
> {
  return buildStageCarrierConstruction(
    "pouch",
    params,
    seed,
    (builder, d, slots) => {
      layCartridgeBox(builder, d, slots, facingWearerStageCarrierConstruction);
    },
  );
}
