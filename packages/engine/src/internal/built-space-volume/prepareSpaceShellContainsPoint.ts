import type {
  IAutoMovieMeshWinding,
  IAutoMovieSpaceShell,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineGeometry,
} from "../../geometry/AutoMovieEngineGeometry";

/**
 * Bind a boundary-inclusive space-shell winding query.
 *
 * Skip invalid and incomplete index triples. No remaining triangles means
 * empty volume. A consistently inward-wound void cancels the outer winding.
 */
export function prepareSpaceShellContainsPoint(
  shell: IAutoMovieSpaceShell,
): (point: IAutoMovieVector3) => boolean {
  let winding: ReturnType<typeof AutoMovieEngineGeometry.createMeshWindingQuery> | null | undefined;
  return (point) => {
    if (winding === undefined) winding = prepareWinding(shell);
    if (winding === null) return false;
    const answer: IAutoMovieMeshWinding = winding([point.x, point.y, point.z]);
    return answer.surface || answer.inside;
  };
}

function prepareWinding(
  shell: IAutoMovieSpaceShell,
): ReturnType<typeof AutoMovieEngineGeometry.createMeshWindingQuery> | null {
  const { triangles, vertices } = shell;
  const positions: number[] = [];
  for (let face = 0; face + 2 < triangles.length; face += 3) {
    const a = vertices[triangles[face]!];
    const b = vertices[triangles[face + 1]!];
    const c = vertices[triangles[face + 2]!];
    if (a === undefined || b === undefined || c === undefined) continue;
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  if (positions.length === 0) return null;
  return AutoMovieEngineGeometry.createMeshWindingQuery({
    positions,
    normals: null,
    uvs: null,
    indices: null,
    skin: null,
  });
}
