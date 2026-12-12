import type { ISweepMeshRing } from "./ISweepMeshRing";

/** A prepared end-ring triangulation and its outward direction. */
export interface ISweepMeshCap {
  /** Sign of the cap normal along the local spine tangent. */
  outward: -1 | 1;

  /** Canonical ring and oriented frame of the cap. */
  ring: ISweepMeshRing;

  /** Counter-clockwise triangles in the cap's local plane. */
  triangles: number[];
}
