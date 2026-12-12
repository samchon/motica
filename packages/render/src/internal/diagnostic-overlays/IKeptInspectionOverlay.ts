import type * as THREE from "three";

import type { IAutoMovieRenderInspectionOverlay } from "../../scene/IAutoMovieRenderInspectionOverlay";
import type { IKeptInspectionMark } from "./IKeptInspectionMark";

/**
 * The cubes built for one sequence of colours and stroke.
 */
export interface IKeptInspectionOverlay {
  overlay: IAutoMovieRenderInspectionOverlay;
  marks: IKeptInspectionMark[];
  fills: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial> | null;
  stroke: number;
  width: number;
  height: number;
}
