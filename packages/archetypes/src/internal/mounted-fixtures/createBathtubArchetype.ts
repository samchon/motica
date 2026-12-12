import type { AutoMovieArchetypeBathtub } from "../../architecture/AutoMovieArchetypeBathtub";
import type { AutoMovieArchetypeSanitary } from "../../architecture/AutoMovieArchetypeSanitary";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { SANITARY_BANDS } from "../plumbing-fixtures/SANITARY_BANDS";
import { bathtubSanitaryConstruction } from "../plumbing-fixtures/bathtubSanitaryConstruction";
import { fixtureDrawSanitary } from "./fixtureDrawSanitary";
import { installedFixtureDraw } from "./installedFixtureDraw";

/** A wall-backed bathtub with a front rim and a well floor. */
export function createBathtubArchetype(
  params: AutoMovieArchetypeBathtub.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBathtub.Affordance,
  AutoMovieArchetypeBathtub.Dimension
> {
  return installedFixtureDraw<
    AutoMovieArchetypeBathtub.Affordance,
    AutoMovieArchetypeSanitary.Dimension
  >(
    "sanitary",
    "bath",
    fixtureDrawSanitary,
    SANITARY_BANDS.bathtub,
    SANITARY_BANDS,
    params,
    seed,
    bathtubSanitaryConstruction,
  );
}
