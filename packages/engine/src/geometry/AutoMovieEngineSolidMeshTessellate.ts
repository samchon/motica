import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { solidMeshTessellateBridge } from "../internal/solid-mesh/solidMeshTessellateBridge";
import { solidMeshTessellateClose } from "../internal/solid-mesh/solidMeshTessellateClose";
import { solidMeshTessellateSeam } from "../internal/solid-mesh/solidMeshTessellateSeam";

/** Published seam strips, pole fans and explicit external-ring bridges. */
export namespace AutoMovieEngineSolidMeshTessellate {
  /** Evaluate both source rails and the published blend's interior rows. */
  export function seam(
    mesh: IAutoMovieSolidMesh.IMesh,
    seam: IAutoMovieSolidMesh.ISeam,
  ): IAutoMovieResult<IAutoMovieSolidMesh.IJoined, IAutoMovieGeometryError, null> {
    return solidMeshTessellateSeam(mesh, seam);
  }

  /** Emit an endpoint fan opposite its positive native boundary traversal. */
  export function close(
    mesh: IAutoMovieSolidMesh.IMesh,
    triangles: readonly [number, number, number][],
    surface: IAutoMovieSolidSurface,
    inverted: boolean,
  ): void {
    return solidMeshTessellateClose(mesh, triangles, surface, inverted);
  }

  /** Join an explicit event ring to its admitted open endpoint cycle. */
  export function bridge(
    mesh: IAutoMovieSolidMesh.IMesh,
    ring: readonly number[],
    cycle: readonly number[],
    out: Readonly<AutoMovieVector3Tuple>,
  ): [number, number, number][] {
    return solidMeshTessellateBridge(mesh, ring, cycle, out);
  }
}
