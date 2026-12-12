import type {
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieMeshTopology,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { inspectMeshTopology } from "../mesh-inspection/inspectMeshTopology";

/** Refuse a rounded result that does not form a nonempty oriented solid. */
export function solidSplitClosed(
  mesh: IAutoMovieMesh,
): IAutoMovieResult<IAutoMovieMesh | null, IAutoMovieGeometryError, null> {
  if (mesh.indices!.length === 0) return { success: true, value: null };
  const topology: IAutoMovieMeshTopology =
    inspectMeshTopology(mesh);
  if (
    !topology.watertight ||
    topology.degenerate !== 0 ||
    topology.volume <= 0
  )
    return refuseGeometry("mesh", "A solid split half does not form a closed positive volume.", {
      path: "$output.topology",
      value: topology,
    });
  return { success: true, value: mesh };
}
