import type {
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieMeshPiece,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMeshWeldGrid } from "../../constants/AutoMovieEngineMeshWeldGrid";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { triangleIndicesOf } from "../mesh-topology/triangleIndicesOf";
import { measureMeshPieces } from "../mesh-inspection/measureMeshPieces";
import type { AutoMovieEngineSolidSplit } from "../../geometry/AutoMovieEngineSolidSplit";
import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { ISolidSplitBoundaryEdge } from "./ISolidSplitBoundaryEdge";
import type { ISolidSplitMeshWriter } from "./ISolidSplitMeshWriter";
import type { ISolidSplitVertex } from "./ISolidSplitVertex";
import type { SolidSplitScalar } from "./SolidSplitScalar";
import { solidSplitClosed } from "./solidSplitClosed";
import { solidSplitIntersect } from "./solidSplitIntersect";
import { solidSplitKey } from "./solidSplitKey";
import { solidSplitPointKey } from "./solidSplitPointKey";
import { solidSplitPrepareDistance } from "./solidSplitPrepareDistance";
import { solidSplitTriple } from "./solidSplitTriple";
import { solidSplitWriteCaps } from "./solidSplitWriteCaps";
import { solidSplitWriteMesh } from "./solidSplitWriteMesh";
import { solidSplitWritePolygon } from "./solidSplitWritePolygon";

function sourceIndices(
  mesh: IAutoMovieMesh,
): IAutoMovieResult<readonly number[], IAutoMovieGeometryError, null> {
  try {
    return { success: true, value: triangleIndicesOf(mesh, "solid split source") };
  } catch (error: unknown) {
    return refuseGeometry("mesh", error instanceof Error ? error.message : String(error), {
      path: "$input.mesh",
    });
  }
}

export function solidSplitSplitByPlane(
  mesh: IAutoMovieMesh,
  plane: AutoMovieEngineSolidSplit.IPlane,
): IAutoMovieResult<AutoMovieEngineSolidSplit.ISplit, IAutoMovieGeometryError, AutoMovieEngineSolidSplit.ISplit | null> {
  if (
    mesh.skin !== null ||
    (mesh.targets?.length ?? 0) !== 0 ||
    mesh.physicalVertices !== undefined
  )
    return refuseGeometry("mesh", "Solid splitting needs rigid geometry with positional seams.", {
      path: "$input.mesh",
    });
  if (![plane.origin.x, plane.origin.y, plane.origin.z, plane.normal.x, plane.normal.y, plane.normal.z].every(Number.isFinite))
    return refuseGeometry("construction", "A solid split plane needs a finite origin and normal.", {
      path: "$input.plane",
      value: plane,
    });
  const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    plane.normal,
  );
  if (normal.x === 0 && normal.y === 0 && normal.z === 0)
    return refuseGeometry("construction", "A solid split plane needs a nonzero normal.", {
      path: "$input.plane.normal",
      value: plane.normal,
    });
  const distance: (point: IAutoMovieVector3) => SolidSplitScalar = solidSplitPrepareDistance(
    plane,
  );
  const admitted = sourceIndices(mesh);
  if (!admitted.success) return admitted;
  const indices = admitted.value;
  const pieces = measureMeshPieces(mesh);
  if (
    pieces.length === 0 ||
    pieces.some(
      (piece: IAutoMovieMeshPiece): boolean =>
        !piece.manifold ||
        !piece.consistentlyWound ||
        piece.boundaryLoops !== 0,
    ) ||
    pieces.reduce(
      (count: number, piece: IAutoMovieMeshPiece): number => count + piece.faces,
      0,
    ) * 3 !== indices.length
  )
    return refuseGeometry("mesh", "Solid splitting needs closed, consistently wound shells.", {
      path: "$input.mesh",
      value: pieces,
    });

  const negative: ISolidSplitMeshWriter = solidSplitWriteMesh(mesh);
  const positive: ISolidSplitMeshWriter = solidSplitWriteMesh(mesh);
  const referenced: Map<number, ISolidSplitVertex> = new Map();
  const welded: Map<string, ISolidSplitVertex> = new Map();
  const crossing: Map<number | string, ISolidSplitVertex> = new Map();
  const edgeKey: (a: number, b: number) => number | string =
    AutoMovieEngineMath.createMeshEdgeKey(mesh.positions.length / 3);
  const boundary: Map<string, ISolidSplitBoundaryEdge> = new Map();
  const ends: Set<string> = new Set();
  function vertex(index: number): IAutoMovieResult<ISolidSplitVertex, IAutoMovieGeometryError, null> {
    const saved: ISolidSplitVertex | undefined = referenced.get(index);
    if (saved !== undefined) return { success: true, value: saved };
    const point: IAutoMovieVector3 = solidSplitTriple(mesh.positions, index);
    if (![point.x, point.y, point.z].every(Number.isFinite))
      return refuseGeometry("mesh", "A solid split source vertex has non-finite coordinates.", {
        path: `$input.mesh.positions[${index}]`,
        value: point,
      });
    const cell: string = solidSplitPointKey(
      Math.round(point.x * AutoMovieEngineMeshWeldGrid),
      Math.round(point.y * AutoMovieEngineMeshWeldGrid),
      Math.round(point.z * AutoMovieEngineMeshWeldGrid),
    );
    const previous: ISolidSplitVertex | undefined = welded.get(cell);
    if (
      previous !== undefined &&
      (previous.point.x !== point.x ||
        previous.point.y !== point.y ||
        previous.point.z !== point.z)
    )
      return refuseGeometry("mesh", "Solid splitting needs exact positions at welded seams.", {
        path: `$input.mesh.positions[${index}]`,
        value: point,
      });
    const signed: SolidSplitScalar = previous?.distance ?? distance(point);
    if (signed.numerator === 0n)
      return refuseGeometry("construction", "A solid split plane touches a source vertex.", {
        path: "$input.plane",
        value: { index, point },
      });
    const result: ISolidSplitVertex = {
      point,
      normal: mesh.normals === null ? null : solidSplitTriple(mesh.normals, index),
      uv:
        mesh.uvs === null
          ? null
          : { x: mesh.uvs[index * 2]!, y: mesh.uvs[index * 2 + 1]! },
      ...(mesh.colors === undefined ? {} : { color: solidSplitTriple(mesh.colors, index) }),
      ...(mesh.reliefWeights === undefined
        ? {}
        : { relief: mesh.reliefWeights[index]! }),
      distance: signed,
    };
    if (previous === undefined) welded.set(cell, result);
    referenced.set(index, result);
    return { success: true, value: result };
  }
  for (let first: number = 0; first < indices.length; first += 3) {
    const firstVertex = vertex(indices[first]!);
    if (!firstVertex.success) return firstVertex;
    const secondVertex = vertex(indices[first + 1]!);
    if (!secondVertex.success) return secondVertex;
    const thirdVertex = vertex(indices[first + 2]!);
    if (!thirdVertex.success) return thirdVertex;
    const a = firstVertex.value;
    const b = secondVertex.value;
    const c = thirdVertex.value;
    const below: boolean = a.distance.numerator < 0n;
    if (
      below === (b.distance.numerator < 0n) &&
      below === (c.distance.numerator < 0n)
    ) {
      (below ? negative : positive).triangle(a, b, c);
      continue;
    }
    const corners: readonly ISolidSplitVertex[] = [a, b, c];
    const lower: ISolidSplitVertex[] = [];
    const upper: ISolidSplitVertex[] = [];
    for (let corner: number = 0; corner < 3; ++corner) {
      const next: number = (corner + 1) % 3;
      const from: ISolidSplitVertex = corners[corner]!;
      const to: ISolidSplitVertex = corners[next]!;
      const side: boolean = from.distance.numerator < 0n;
      (side ? lower : upper).push(from);
      if (side === (to.distance.numerator < 0n)) continue;
      const i: number = indices[first + corner]!;
      const j: number = indices[first + next]!;
      const id: number | string = edgeKey(Math.min(i, j), Math.max(i, j));
      let point: ISolidSplitVertex | undefined = crossing.get(id);
      if (point === undefined) {
        point = i < j ? solidSplitIntersect(from, to) : solidSplitIntersect(to, from);
        crossing.set(id, point);
      }
      lower.push(point);
      upper.push(point);
    }
    solidSplitWritePolygon(negative, lower);
    solidSplitWritePolygon(positive, upper);
    for (let i: number = 0; i < lower.length; ++i) {
      const to: ISolidSplitVertex = lower[i]!;
      const from: ISolidSplitVertex = lower[(i + 1) % lower.length]!;
      if (to.distance.numerator !== 0n || from.distance.numerator !== 0n)
        continue;
      const start: string = solidSplitKey(from.point);
      const end: string = solidSplitKey(to.point);
      if (start === end || boundary.has(start) || ends.has(end))
        return refuseGeometry("mesh", "A solid split section has an ambiguous boundary vertex.", {
          path: "$output.rim",
          value: { start, end },
        });
      // Reverse the clipped face's boundary edge to face outward from the
      // negative solid. The same cap is reversed for the positive solid.
      boundary.set(start, { from, end });
      ends.add(end);
    }
  }
  if (boundary.size !== 0) {
    const capped = solidSplitWriteCaps(boundary, normal, plane.origin, negative, positive);
    if (!capped.success) return capped;
  }
  const lower = solidSplitClosed(negative.mesh);
  const upper = solidSplitClosed(positive.mesh);
  const value = { negative: lower.value, positive: upper.value };
  if (lower.success && upper.success) return { success: true, value };
  return {
    success: false,
    value: value.negative === null && value.positive === null ? null : value,
    errors: [
      ...(lower.success ? [] : lower.errors),
      ...(upper.success ? [] : upper.errors),
    ],
  };
}
