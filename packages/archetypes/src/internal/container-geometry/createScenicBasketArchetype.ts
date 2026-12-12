import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeScenicBasket } from "../../props/AutoMovieArchetypeScenicBasket";
import { basketsScenicContainerConstruction } from "./basketsScenicContainerConstruction";

/** Build a coil or fish basket with its lower face at model Y zero. */
export function createScenicBasketArchetype(
  params: AutoMovieArchetypeScenicBasket.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeScenicBasket.Affordance,
  AutoMovieArchetypeScenicBasket.Dimension
> {
  return basketsScenicContainerConstruction(params.kind, params, seed);
}
