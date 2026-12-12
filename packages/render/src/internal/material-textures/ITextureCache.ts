import type * as THREE from "three";

import type { AutoMovieRenderTextureLoader } from "../../scene/AutoMovieRenderTextureLoader";

/**
 * One shot's decoded texture assets, the binding wrappers issued over them and
 * their release state.
 */
export interface ITextureCache {
  /** The host-owned loader for assets no model carries. */
  readonly load: AutoMovieRenderTextureLoader;

  /** Each asset's one decode, registered before the host loader runs. */
  readonly pending: Map<string, Promise<THREE.Texture>>;

  /** Each decoded original, by asset id. */
  readonly sources: Map<string, THREE.Texture>;

  /**
   * Where each primed asset id's pixels come from: carried base64 data, or null
   * for the host loader.
   */
  readonly origins: Map<string, string | null>;

  /** Every binding wrapper issued, in issue order. */
  readonly issued: THREE.Texture[];

  /**
   * Actual failed or indeterminate wrappers retained after public bookkeeping
   * closes.
   */
  readonly uncertainRetirements: Set<THREE.Texture>;

  /** Wrappers issued for shared bindings, by canonical binding text. */
  readonly shared: Map<string, THREE.Texture>;

  /** Whether the cache refuses further work. */
  disposed: boolean;

  /**
   * One completion outcome, including a failure, shared by every close caller.
   */
  disposal: Promise<void> | undefined;
}
