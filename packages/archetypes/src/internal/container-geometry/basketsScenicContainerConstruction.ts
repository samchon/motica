import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { CreateScenicContainerDimension } from "./CreateScenicContainerDimension";
import type { ICreateScenicContainerParams } from "./ICreateScenicContainerParams";
import type { ScenicContainerConstructionBasketsContact } from "./ScenicContainerConstructionBasketsContact";
import type { ScenicContainerConstructionBasketsKind } from "./ScenicContainerConstructionBasketsKind";
import { coilBasket } from "./coilBasket";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { fishBasket } from "./fishBasket";

/**
 * Build a lidded coil basket or an open fish basket.
 */
export function basketsScenicContainerConstruction(
  kind: ScenicContainerConstructionBasketsKind,
  params: Omit<ICreateScenicContainerParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<ScenicContainerConstructionBasketsContact, CreateScenicContainerDimension> {
  const admitted = drawScenicContainerConstruction<ScenicContainerConstructionBasketsContact>(
    kind,
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, dimensions } = admitted.value;
  const {
    width,
    depth,
    height,
    mass,
  }: Record<CreateScenicContainerDimension, number> = dimensions;
  if (kind === "coilBasket") coilBasket(builder, width, depth, height);
  else fishBasket(builder, width, depth, height);
  return { success: true, value: builder.build(mass) };
}
