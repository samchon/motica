import { AutoMovieEngineRenderTexture } from "@automovie/engine";
import type {
  AutoMovieTextureBinding,
  IAutoMovieTextureReference,
} from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderTextureResolver } from "../../scene/AutoMovieRenderTextureResolver";
import { minFilter } from "./minFilter";
import { wrapMode } from "./wrapMode";

/**
 * Resolve one material texture binding to a configured `three.js` texture.
 *
 * A missing binding, a missing resolver or an unresolved asset leaves the slot
 * empty. A bare asset-id binding reads in the slot's colour space and UV set
 * 0. The resolver lends a binding-private texture, onto which this
 * writes the colour space, UV channel, optional offset/scale/rotation and
 * optional wrap modes and filters, then marks it for upload; disposal remains
 * with its resolver/cache owner, and decoding may be shared through separate
 * clones.
 */
export function resolveMaterialTexture(
  binding: AutoMovieTextureBinding | null | undefined,
  slotColorSpace: "srgb" | "linear",
  resolver: AutoMovieRenderTextureResolver | undefined,
): THREE.Texture | null {
  if (binding === null || binding === undefined || resolver === undefined)
    return null;
  // The slot is known here, so this is the one normalization on this path;
  // the resolver and every state write below read the canonical reference.
  const reference: IAutoMovieTextureReference =
    AutoMovieEngineRenderTexture.normalizeBinding(binding, slotColorSpace);
  const texture: THREE.Texture | undefined = resolver(reference);
  if (texture === undefined) return null;
  const colorSpace: THREE.ColorSpace =
    reference.colorSpace === "srgb" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.colorSpace = colorSpace;
  texture.channel = reference.texCoord;
  if (reference.transform !== undefined) {
    texture.offset.set(
      reference.transform.offset.x,
      reference.transform.offset.y,
    );
    texture.repeat.set(
      reference.transform.scale.x,
      reference.transform.scale.y,
    );
    texture.rotation = (reference.transform.rotationDeg * Math.PI) / 180;
  }
  const sampler: IAutoMovieTextureReference["sampler"] = reference.sampler;
  const sampling:
    | Pick<THREE.Texture, "wrapS" | "wrapT" | "minFilter" | "magFilter">
    | undefined =
    sampler === undefined
      ? undefined
      : {
          wrapS: wrapMode(sampler.wrapS),
          wrapT: wrapMode(sampler.wrapT),
          minFilter: minFilter(sampler.minFilter),
          magFilter:
            sampler.magFilter === "nearest"
              ? THREE.NearestFilter
              : THREE.LinearFilter,
        };
  if (sampling !== undefined) {
    texture.wrapS = sampling.wrapS;
    texture.wrapT = sampling.wrapT;
    texture.minFilter = sampling.minFilter;
    texture.magFilter = sampling.magFilter;
  }
  texture.needsUpdate = true;
  return texture;
}
