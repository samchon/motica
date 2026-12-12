import type { AutoMovieArchetypeSanitary } from "../../architecture/AutoMovieArchetypeSanitary";
import type { AutoMovieArchetypeWashbasin } from "../../architecture/AutoMovieArchetypeWashbasin";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { SANITARY_BANDS } from "../plumbing-fixtures/SANITARY_BANDS";
import { washbasinSanitaryConstruction } from "../plumbing-fixtures/washbasinSanitaryConstruction";
import { fixtureDrawSanitary } from "./fixtureDrawSanitary";
import { installedFixtureDraw } from "./installedFixtureDraw";

/** A wall-backed washbasin with a rim, tap lever and spout contact. */
export function createWashbasinArchetype(
  params: AutoMovieArchetypeWashbasin.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWashbasin.Affordance,
  AutoMovieArchetypeWashbasin.Dimension
> {
  return installedFixtureDraw<
    AutoMovieArchetypeWashbasin.Affordance,
    AutoMovieArchetypeSanitary.Dimension
  >(
    "sanitary",
    "washbasin",
    fixtureDrawSanitary,
    SANITARY_BANDS.washbasin,
    SANITARY_BANDS,
    params,
    seed,
    washbasinSanitaryConstruction,
  );
}
