import type { AutoMovieSemanticKind } from "@automovie/interface";

/** Recognized semantic entity kinds. */
export const SEMANTIC_MASK_KINDS: Record<AutoMovieSemanticKind, true> = {
  building: true,
  space: true,
  boundary: true,
  opening: true,
  element: true,
  node: true,
  "instance-set": true,
  "instance-slot": true,
  "water-body": true,
  "soft-body": true,
  planting: true,
  "surface-graphic": true,
  flame: true,
};
