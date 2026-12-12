import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { solidMeshWriteEmit } from "../internal/solid-mesh/solidMeshWriteEmit";
import { solidMeshWriteFacing } from "../internal/solid-mesh/solidMeshWriteFacing";
import { solidMeshWriteNormal } from "../internal/solid-mesh/solidMeshWriteNormal";
import { solidMeshWriteOutward } from "../internal/solid-mesh/solidMeshWriteOutward";
import { solidMeshWriteOwner } from "../internal/solid-mesh/solidMeshWriteOwner";
import { solidMeshWriteVertex } from "../internal/solid-mesh/solidMeshWriteVertex";

/** Final mesh buffer writes and analytic orientation readings. */
export namespace AutoMovieEngineSolidMeshWrite {
  /** Register the first surface with this unique name, retaining its evaluator. */
  export function owner(
    mesh: IAutoMovieSolidMesh.IMesh,
    surface: IAutoMovieSolidSurface,
  ): number {
    return solidMeshWriteOwner(mesh, surface);
  }

  /** Append one already evaluated point and its declared owner coordinates. */
  export function vertex(
    mesh: IAutoMovieSolidMesh.IMesh,
    p: Readonly<AutoMovieVector3Tuple>,
    owner: number,
    a: number,
    b: number,
  ): number {
    return solidMeshWriteVertex(mesh, p, owner, a, b);
  }

  /**
   * Append a consistently oriented population with one declared turning
   * decision.
   */
  export function emit(
    mesh: IAutoMovieSolidMesh.IMesh,
    triangles: readonly [number, number, number][],
    sign: number | ((t: number) => AutoMovieVector3Tuple),
    known: boolean = false,
  ): void {
    return solidMeshWriteEmit(mesh, triangles, sign, known);
  }

  /** Read one unnormalised chord-triangle normal from positions only. */
  export function normal(
    mesh: Pick<IAutoMovieSolidMesh.IMesh, "positions">,
    triangle: readonly [number, number, number],
  ): AutoMovieVector3Tuple {
    return solidMeshWriteNormal(mesh, triangle);
  }

  /** Sum unit outward normals at corners already expressed on this same face. */
  export function facing(
    mesh: IAutoMovieSolidMesh.IMesh,
    surface: IAutoMovieSolidSurface,
    triangle: readonly [number, number, number],
  ): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    return solidMeshWriteFacing(mesh, surface, triangle);
  }

  /** Read the surface's declared outward analytic normal at its own chart point. */
  export function outward(
    surface: IAutoMovieSolidSurface,
    u: number,
    v: number,
  ): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    return solidMeshWriteOutward(surface, u, v);
  }
}
