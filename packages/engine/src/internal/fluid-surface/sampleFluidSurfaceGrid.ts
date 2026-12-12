import type {
  IAutoMovieFluidState,
  IAutoMovieFluidSurface,
  IAutoMovieVector3,
} from "@automovie/interface";

import { vertexNormals } from "../primitive-meshing/vertexNormals";
import { UP } from "../vectors/vector3/UP";
import type { IFluidSurfaceGrid } from "./IFluidSurfaceGrid";

/**
 * Draw every wet cell and average its samples onto its incident vertices.
 *
 * VTK's vtkCellDataToPointData averages the cells using a point. Here only the
 * wet nonsolid cells own faces, so dry cells and solid obstacles contribute no
 * bed heights or flow to the drawn surface.
 *
 * @see https://vtk.org/doc/nightly/release/9.4/html/classvtkCellDataToPointData.html
 */
export function sampleFluidSurfaceGrid(
  grid: IFluidSurfaceGrid,
  state: IAutoMovieFluidState,
): IAutoMovieFluidSurface {
  const { originY, bed, dry, cells }: IFluidSurfaceGrid = grid;
  const { depth, velocityX, velocityZ }: IAutoMovieFluidState = state;
  const positions: number[] = grid.positions.slice();
  const flow: number[] = new Array<number>(grid.uvs.length).fill(0);
  const contributions: Uint8Array = new Uint8Array(positions.length / 3);
  const indices: number[] = [];
  for (const { index, corners, westFace, northFace } of cells) {
    if (depth[index]! <= dry) continue;
    const [sw, se, nw, ne]: typeof corners = corners;
    indices.push(sw, nw, se, se, nw, ne);
    const height: number = bed[index]! + depth[index]!;
    const xFlow: number = (velocityX[westFace]! + velocityX[westFace + 1]!) / 2;
    const zFlow: number = (velocityZ[index]! + velocityZ[northFace]!) / 2;
    for (const corner of corners) {
      ++contributions[corner]!;
      positions[corner * 3 + 1] += height;
      flow[corner * 2] += xFlow;
      flow[corner * 2 + 1] += zFlow;
    }
  }

  const low: IAutoMovieVector3 = { x: Infinity, y: Infinity, z: Infinity };
  const high: IAutoMovieVector3 = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (let index: number = 0; index < contributions.length; ++index) {
    const at: number = index * 3;
    const count: number = contributions[index]!;
    if (count === 0) {
      positions[at + 1] = originY;
      continue;
    }
    const x: number = positions[at]!;
    const y: number = originY + positions[at + 1]! / count;
    const z: number = positions[at + 2]!;
    positions[at + 1] = y;
    flow[index * 2] /= count;
    flow[index * 2 + 1] /= count;
    low.x = Math.min(low.x, x);
    low.y = Math.min(low.y, y);
    low.z = Math.min(low.z, z);
    high.x = Math.max(high.x, x);
    high.y = Math.max(high.y, y);
    high.z = Math.max(high.z, z);
  }
  return {
    domain: grid.domain,
    step: state.step,
    mesh: {
      positions,
      normals: vertexNormals(positions, indices, UP),
      uvs: grid.uvs.slice(),
      indices,
      skin: null,
    },
    bounds: indices.length === 0 ? null : { min: low, max: high },
    flow,
  };
}
