import type { IAutoMovieTextureReference } from "@automovie/interface";
import type * as THREE from "three";

/**
 * Resolve one canonical texture reference to a binding-private texture
 * instance.
 *
 * Material building normalizes each slot's binding once before calling the
 * resolver, so a bare asset id arrives as UV set 0 in the slot's color space.
 * The host may cache decoded image bytes, but it must return a distinct texture
 * object because this layer writes the reference's UV, sampler, and color-space
 * state onto that object. The resolver owner retires returned wrappers;
 * materials borrow them. Undefined means the host supplies no map.
 */
export type AutoMovieRenderTextureResolver = (
  reference: IAutoMovieTextureReference,
) => THREE.Texture | undefined;
