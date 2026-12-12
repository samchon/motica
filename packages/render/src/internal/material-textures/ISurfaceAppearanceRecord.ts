import type * as THREE from "three";

import type { ISurfaceVertexAdapter } from "../scene-assembly/ISurfaceVertexAdapter";

/**
 * One mesh a surface appearance owns: its restored originals, the owned
 * copies it draws through, and the source values every update starts from.
 */
export interface ISurfaceAppearanceRecord {
  /** Bone whose provider samples this mesh's vertices. */
  bone: string;

  /** Mesh whose geometry and material the appearance replaced. */
  mesh: THREE.Mesh;

  /** Geometry restored on disposal while the mesh still draws the copy. */
  originalGeometry: THREE.BufferGeometry;

  /** Material restored on disposal while the mesh still draws the copies. */
  originalMaterial: THREE.Material | THREE.Material[];

  /** Owned geometry copy carrying written positions and vertex colors. */
  geometry: THREE.BufferGeometry;

  /** Owned material copies with vertex colors enabled. */
  materials: THREE.Material[];

  /** Source mesh-local positions every update starts from. */
  positions: Float32Array;

  /** Source vertex colors, white where the geometry had none. */
  colors: Float32Array;

  /** Whether positions or their derived geometry may need restoration. */
  moved: boolean;

  /** Posed-point queries and inverse skin differential of the mesh. */
  adapter: ISurfaceVertexAdapter | null;
}
