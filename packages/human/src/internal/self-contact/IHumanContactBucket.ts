import type { IAutoMovieMeshQueryHierarchy } from "@automovie/interface";

/** A group of nearby triangles enclosed by their actual posed bounds. */
export interface IHumanContactBucket extends IAutoMovieMeshQueryHierarchy.IEntry {
  /** Source triangles whose box centres fall in this cell. */
  faces: number[];
}
