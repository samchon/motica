import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeHingedCabinet } from "../../furniture/AutoMovieArchetypeHingedCabinet";
import { hingedStorageMechanisms } from "./hingedStorageMechanisms";

/** Build a wardrobe or a single-tier locker. */
export function createHingedCabinetArchetype(
  params: AutoMovieArchetypeHingedCabinet.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHingedCabinet.Affordance,
  AutoMovieArchetypeHingedCabinet.Dimension
> {
  return hingedStorageMechanisms(params.kind, params, seed);
}
