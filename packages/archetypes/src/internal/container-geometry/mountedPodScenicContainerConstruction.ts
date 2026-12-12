import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { CreateScenicContainerDimension } from "./CreateScenicContainerDimension";
import type { ICreateScenicContainerParams } from "./ICreateScenicContainerParams";
import type { ScenicContainerConstructionMountedPodContact } from "./ScenicContainerConstructionMountedPodContact";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { podScenicContainerConstruction } from "./podScenicContainerConstruction";

/**
 * Build a cargo pod with both a stacking cap and a lower mounting socket.
 */
export function mountedPodScenicContainerConstruction(
  params: Omit<ICreateScenicContainerParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<ScenicContainerConstructionMountedPodContact, CreateScenicContainerDimension> {
  const admitted = drawScenicContainerConstruction<ScenicContainerConstructionMountedPodContact>(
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

  builder.affordance({
    id: "mount",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(mass) };
}
