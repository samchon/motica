import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { CreateScenicContainerDimension } from "./CreateScenicContainerDimension";
import type { ICreateScenicContainerParams } from "./ICreateScenicContainerParams";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { podScenicContainerConstruction } from "./podScenicContainerConstruction";

/**
 * Replay the scenic cargo pod with its cap stacking footprint.
 */
export function scenicPodScenicContainerConstruction(
  params: Omit<ICreateScenicContainerParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<"top", CreateScenicContainerDimension> {
  const admitted = drawScenicContainerConstruction<"top">(
    "cargoPod",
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
  podScenicContainerConstruction(builder, width, depth, height);
  return { success: true, value: builder.build(mass) };
}
