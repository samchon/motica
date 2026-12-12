import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { CreateScenicContainerAffordance } from "./CreateScenicContainerAffordance";
import type { CreateScenicContainerDimension } from "./CreateScenicContainerDimension";
import type { ICreateScenicContainerParams } from "./ICreateScenicContainerParams";
import { createMoldedCrateArchetype } from "./createMoldedCrateArchetype";
import { createPlankCofferArchetype } from "./createPlankCofferArchetype";
import { createScenicBasketArchetype } from "./createScenicBasketArchetype";
import { scenicPodScenicContainerConstruction } from "./scenicPodScenicContainerConstruction";
import { SCENIC_CONTAINER_BANDS } from "./SCENIC_CONTAINER_BANDS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * Replay a saved scenicContainer variant with the original dimensions,
 * identifier and model choices.
 *
 * A saved cargo pod keeps its original single top surface. The named
 * AutoMovieArchetypeCargoPod.create builds the same geometry and adds the bottom `mount`
 * for stacking, so the saved selector keeps the surface-only construction.
 *
 * @param params The historic selector and optional fixed settings in the
 *   original units.
 * @param seed Draws the omitted settings. Omit it for the original seedless
 *   defaults.
 * @returns The original generated model and its local contacts.
 * @throws {IAutoMovieArchetypeError} If the selector or any author setting is
 *   outside its admitted range.
 */
export function createScenicContainer(
  params: ICreateScenicContainerParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  CreateScenicContainerAffordance,
  CreateScenicContainerDimension
> {
  // Saved inputs are a wider record. The selected producer checks them with its own draw.
  // The saved input spans every variant, so each variant narrows its own kind
  // and model against the lists it makes before it draws.
  if (!Object.hasOwn(SCENIC_CONTAINER_BANDS, params.kind))
    return refuseArchetypeVariant("scenicContainer", "kind", params.kind, SCENIC_CONTAINER_BANDS);
  switch (params.kind) {
    case "cargoPod":
      return scenicPodScenicContainerConstruction(params, seed);
    case "coilBasket":
      return createScenicBasketArchetype(
        { ...params, kind: "coilBasket" },
        seed,
      );
    case "woodenFishBasket":
      return createScenicBasketArchetype(
        { ...params, kind: "woodenFishBasket" },
        seed,
      );
    case "plankCoffer":
      return createPlankCofferArchetype({ ...params }, seed);
    case "moldedCrate":
      return createMoldedCrateArchetype({ ...params }, seed);
  }
}
