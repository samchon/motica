import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeCargoPod } from "../../props/AutoMovieArchetypeCargoPod";
import { mountedPodScenicContainerConstruction } from "./mountedPodScenicContainerConstruction";

/** Build a cargo pod with a bottom centre at the model origin. */
export function createCargoPodArchetype(
  params: AutoMovieArchetypeCargoPod.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCargoPod.Affordance,
  AutoMovieArchetypeCargoPod.Dimension
> {
  return mountedPodScenicContainerConstruction(params, seed);
}
