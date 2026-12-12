import type * as THREE from "three";

/** A reusable GPU position inspection for a live posed model. */
export interface IAutoMovieRenderSkinReadback {
  /**
   * Draw each skinned part and each of its morph regions as points.
   *
   * Call outside a draw on a WebGL renderer with float color attachments.
   * The visitor borrows xyz triples in mesh-local metres and in the piece's
   * own vertex order until it returns. An indexed draw must reference every
   * vertex. The reader restores the caller's render target and clear settings
   * even if the visitor throws.
   *
   * @throws If a draw misses a vertex or the reader has been disposed.
   */
  read(
    renderer: THREE.WebGLRenderer,
    visit: (part: string, mesh: THREE.SkinnedMesh, positions: Float32Array) => void,
  ): void;

  /** Release inspection resources. The model and renderer remain usable. */
  dispose(): void;
}
