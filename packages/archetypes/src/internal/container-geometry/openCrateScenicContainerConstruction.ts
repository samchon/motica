import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { CreateScenicContainerDimension } from "./CreateScenicContainerDimension";
import type { ICreateScenicContainerParams } from "./ICreateScenicContainerParams";
import { crate } from "./crate";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";

/**
 * Build an open molded crate with a stacking footprint inside the rim.
 */
export function openCrateScenicContainerConstruction(
  params: Omit<ICreateScenicContainerParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<"inside", CreateScenicContainerDimension> {
  const admitted = drawScenicContainerConstruction<"inside">("moldedCrate", params, seed);
  if (!admitted.success) return admitted;
  const { builder, dimensions } = admitted.value;
  const {
    width,
    depth,
    height,
    mass,
  }: Record<CreateScenicContainerDimension, number> = dimensions;
  crate(builder, width, depth, height);
  return { success: true, value: builder.build(mass) };
}
