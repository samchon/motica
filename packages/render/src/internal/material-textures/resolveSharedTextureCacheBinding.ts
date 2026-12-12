import type { AutoMovieTextureBinding } from "@automovie/interface";
import type * as THREE from "three";

import type { ITextureCache } from "./ITextureCache";
import { assertTextureCacheLive } from "./assertTextureCacheLive";
import { canonicalTextureBinding } from "./canonicalTextureBinding";
import { resolveTextureCacheBinding } from "./resolveTextureCacheBinding";

/**
 * Issue one wrapper per distinct object binding and share it among equal ones.
 *
 * Equal object bindings make `resolveMaterialTexture` write the same state onto
 * their wrapper. A bare asset-id binding takes its colour space from the slot
 * it fills, which it does not name, so it always receives a fresh wrapper.
 */
export function resolveSharedTextureCacheBinding(
  cache: ITextureCache,
  binding: AutoMovieTextureBinding,
): THREE.Texture {
  assertTextureCacheLive(cache);
  if (typeof binding === "string")
    return resolveTextureCacheBinding(cache, binding);
  const key: string = canonicalTextureBinding(binding);
  const found: THREE.Texture | undefined = cache.shared.get(key);
  if (found !== undefined) return found;
  const issued: THREE.Texture = resolveTextureCacheBinding(cache, binding);
  cache.shared.set(key, issued);
  return issued;
}
