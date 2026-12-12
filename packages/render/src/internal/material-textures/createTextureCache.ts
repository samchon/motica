import type * as THREE from "three";

import type { AutoMovieRenderTextureLoader } from "../../scene/AutoMovieRenderTextureLoader";
import type { ITextureCache } from "./ITextureCache";

/** An empty, live texture cache over one host-owned loader. */
export function createTextureCache(
  load: AutoMovieRenderTextureLoader,
): ITextureCache {
  return {
    load,
    pending: new Map<string, Promise<THREE.Texture>>(),
    sources: new Map<string, THREE.Texture>(),
    origins: new Map<string, string | null>(),
    issued: [],
    uncertainRetirements: new Set<THREE.Texture>(),
    shared: new Map<string, THREE.Texture>(),
    disposed: false,
    disposal: undefined,
  };
}
