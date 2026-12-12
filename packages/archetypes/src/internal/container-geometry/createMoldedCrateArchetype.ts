import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeMoldedCrate } from "../../props/AutoMovieArchetypeMoldedCrate";
import { openCrateScenicContainerConstruction } from "./openCrateScenicContainerConstruction";

/** Build a ribbed crate around a flat floor, with its bottom at Y zero. */
export function createMoldedCrateArchetype(
  params: AutoMovieArchetypeMoldedCrate.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMoldedCrate.Affordance,
  AutoMovieArchetypeMoldedCrate.Dimension
> {
  return openCrateScenicContainerConstruction(params, seed);
}
