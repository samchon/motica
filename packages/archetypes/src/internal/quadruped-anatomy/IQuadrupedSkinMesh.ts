/**
 * A quadruped skin's buffers while its tubes are written, in glTF's flat
 * layout (`IAutoMovieMesh`, `IAutoMovieMeshPartSkin`).
 */
export interface IQuadrupedSkinMesh {
  /** Vertex positions `[x,y,z,...]` at rest, model metres. */
  positions: number[];

  /** Outward-wound triangles, three vertex indices each. */
  indices: number[];

  /** Each vertex's four joint places in the skin's joints. */
  boneIndices: number[];

  /** Each vertex's four weights, summing to one. */
  weights: number[];
}
