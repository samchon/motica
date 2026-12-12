import type {
  IAutoMovieFluidSurface,
  IAutoMovieWaterFeatureFrame,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IAutoMovieRenderFluidSprayObject } from "../../scene/IAutoMovieRenderFluidSprayObject";
import type { IAutoMovieRenderFluidSurfaceObject } from "../../scene/IAutoMovieRenderFluidSurfaceObject";

/** One water feature drawn by the film host, with its prepared lowering. */
export interface IMountedWaterFeature {
  /** The engine lowering bound to the feature and its domain. */
  readonly read: (
    time: number,
    cameraDistance?: number,
  ) => IAutoMovieWaterFeatureFrame;

  /** The free-surface mesh. */
  readonly surface: IAutoMovieRenderFluidSurfaceObject;

  /** The spray point cloud. */
  readonly spray: IAutoMovieRenderFluidSprayObject;

  /** Centre of the domain lattice, the spray's level-of-detail origin. */
  readonly centre: THREE.Vector3;

  /** The surface the mesh holds, so a repeated step is not uploaded again. */
  uploaded: IAutoMovieFluidSurface;
}
