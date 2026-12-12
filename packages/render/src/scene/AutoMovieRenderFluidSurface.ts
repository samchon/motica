import type {
  AutoMovieWaterFeatureMode,
  IAutoMovieFluidSpraySample,
  IAutoMovieFluidSurface,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IBuildFluidSprayObjectProps } from "../internal/soft-surface/IBuildFluidSprayObjectProps";
import type { IBuildFluidSurfaceObjectProps } from "../internal/soft-surface/IBuildFluidSurfaceObjectProps";
import { buildFluidSpray } from "../internal/soft-surface/buildFluidSpray";
import { buildFluidSurface } from "../internal/soft-surface/buildFluidSurface";
import type { IAutoMovieRenderFluidSprayObject } from "./IAutoMovieRenderFluidSprayObject";
import type { IAutoMovieRenderFluidSurfaceObject } from "./IAutoMovieRenderFluidSurfaceObject";

/** Public operations for Auto Movie Render Fluid Surface. */
export namespace AutoMovieRenderFluidSurface {
  /**
   * Project one engine-derived spray sample into a point cloud.
   *
   * Each update writes positions, sizes and age ratios directly into owned
   * Float32 buffers and reuses compatible storage. For packed positions, the
   * upload also finds the box centre for the point cloud's culling sphere.
   * The point cloud borrows a supplied material and owns its default material.
   */
  export function buildSprayObject(
    props: IBuildFluidSprayObjectProps,
  ): IAutoMovieRenderFluidSprayObject {
    return buildFluidSpray(props);
  }

  /**
   * Project one engine-derived free surface into a `three.js` mesh.
   *
   * Positions, normals, UVs, the per-vertex flow vector and triangle indices
   * come from the Engine surface. Each update copies their values into
   * compatible owned buffers when available. A supplied shader can read
   * `aFlow` and `flowing`.
   *
   * Each update puts the supplied wet bounds on the mesh for framing and
   * culling. A dry surface stays hidden.
   */
  export function buildFluidSurfaceObject(
    props: IBuildFluidSurfaceObjectProps,
  ): IAutoMovieRenderFluidSurfaceObject {
    return buildFluidSurface(props);
  }

  /** Inputs for projecting one spray sample into a point cloud. */
  export interface IBuildSprayProps {
    /** The engine-derived spray sample with its bounded particles. */
    sample: IAutoMovieFluidSpraySample;
    /** Point material; a default the object owns is created when absent. */
    material?: THREE.PointsMaterial;
  }

  /** Inputs for projecting one free surface into a mesh. */
  export interface IBuildSurfaceProps {
    /** The engine-derived free surface the mesh copies. */
    surface: IAutoMovieFluidSurface;
    /** Water material; a translucent default is created when absent. */
    material?: THREE.Material;
    /**
     * Feature mode recorded as flowing metadata; a supplied shader may consume
     * it.
     */
    mode?: AutoMovieWaterFeatureMode;
  }
}
