import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { CreateScenicContainerDimension } from "./CreateScenicContainerDimension";
import type { ICreateScenicContainerParams } from "./ICreateScenicContainerParams";
import { coffer } from "./coffer";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";

/**
 * Build a closed plank coffer with a stacking footprint on its lid.
 */
export function closedCofferScenicContainerConstruction(
  params: Omit<ICreateScenicContainerParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<"top", CreateScenicContainerDimension> {
  const admitted = drawScenicContainerConstruction<"top">(
    "plankCoffer",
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
  coffer(builder, width, depth, height);
  return { success: true, value: builder.build(mass) };
}
