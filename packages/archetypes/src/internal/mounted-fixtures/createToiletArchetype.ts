import type { AutoMovieArchetypeSanitary } from "../../architecture/AutoMovieArchetypeSanitary";
import type { AutoMovieArchetypeToilet } from "../../architecture/AutoMovieArchetypeToilet";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { SANITARY_BANDS } from "../plumbing-fixtures/SANITARY_BANDS";
import { toiletSanitaryConstruction } from "../plumbing-fixtures/toiletSanitaryConstruction";
import { fixtureDrawSanitary } from "./fixtureDrawSanitary";
import { installedFixtureDraw } from "./installedFixtureDraw";

/** A wall-backed toilet with a forward-facing seat and a lowering lid. */
export function createToiletArchetype(
  params: AutoMovieArchetypeToilet.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeToilet.Affordance,
  AutoMovieArchetypeToilet.Dimension
> {
  return installedFixtureDraw<
    AutoMovieArchetypeToilet.Affordance,
    AutoMovieArchetypeSanitary.Dimension
  >(
    "sanitary",
    "toilet",
    fixtureDrawSanitary,
    SANITARY_BANDS.toilet,
    SANITARY_BANDS,
    params,
    seed,
    toiletSanitaryConstruction,
  );
}
