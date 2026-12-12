import type { IAutoMovieMeshPartSkin } from "@automovie/interface";
import type * as THREE from "three";

/** A part-skinned mesh a model builder made, waiting for its joint parts. */
export interface IPartSkinBinding {
  /** Id of the part the mesh draws. */
  part: string;

  /** The mesh, built and placed under the model's group. */
  mesh: THREE.SkinnedMesh;

  /** Its part skin. */
  skin: IAutoMovieMeshPartSkin;
}
