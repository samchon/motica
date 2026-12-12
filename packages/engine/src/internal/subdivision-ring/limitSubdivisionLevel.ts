import type {
  IAutoMovieLimitSubdivisionLevel,
  IAutoMovieSubdivisionLevel,
  IAutoMovieSubdivisionRing,
  IAutoMovieSubdivisionRingEigenbasis,
  IAutoMovieSubdivisionTopology,
} from "@automovie/interface";

import { decaySubdivisionSharpness } from "../subdivision-refinement/decaySubdivisionSharpness";
import { refineSubdivisionPoints } from "../subdivision-refinement/refineSubdivisionPoints";
import type { ILimitSubdivisionLevelLimit } from "./ILimitSubdivisionLevelLimit";
import type { SubdivisionRingEigenbasisReader } from "./SubdivisionRingEigenbasisReader";
import { prepareSubdivisionRingEigenbasis } from "./prepareSubdivisionRingEigenbasis";
import { readSubdivisionRingLimit } from "./readSubdivisionRingLimit";
import { stepSubdivisionRing } from "./stepSubdivisionRing";

export function limitSubdivisionLevel(
  level: IAutoMovieSubdivisionLevel,
): IAutoMovieLimitSubdivisionLevel.IResult {
  const topology: IAutoMovieSubdivisionTopology = level.topology;
  const vertexCount: number = topology.vertexCount;
  const faceBase: number = vertexCount + topology.edgeSharpness.length;
  const points: number[] = refineSubdivisionPoints(
    topology,
    level.positions,
  ).points;
  function point(index: number): number[] {
    return points.slice(index * 3, index * 3 + 3);
  }
  const positions: number[] = new Array<number>(vertexCount * 3);
  const normals: number[] = [];
  const cornerNormals: number[] = new Array<number>(
    topology.faceVertices.length,
  );
  const eigenbases: Map<string, SubdivisionRingEigenbasisReader> = new Map();
  function basisOf(
    ring: IAutoMovieSubdivisionRing,
  ): IAutoMovieSubdivisionRingEigenbasis.IResult {
    const faces: number = ring.diagonals.length / 3;
    const key: string = `${faces}:${ring.sharpness.join(",")}`;
    let basis: SubdivisionRingEigenbasisReader | undefined =
      eigenbases.get(key);
    if (basis === undefined) {
      basis = prepareSubdivisionRingEigenbasis(ring.sharpness, faces);
      eigenbases.set(key, basis);
    }
    return basis(ring);
  }
  for (let v: number = 0; v < vertexCount; ++v) {
    const edges: number[] = topology.fanEdges.slice(
      topology.fanEdgeOffsets[v],
      topology.fanEdgeOffsets[v + 1],
    );
    const corners: number[] = topology.fanCorners.slice(
      topology.fanCornerOffsets[v],
      topology.fanCornerOffsets[v + 1],
    );
    let ring: IAutoMovieSubdivisionRing = {
      centre: point(v),
      edges: edges.flatMap((e: number): number[] => point(vertexCount + e)),
      diagonals: corners.flatMap((c: number): number[] =>
        point(faceBase + topology.cornerFaces[c]!),
      ),
      sharpness: edges.map((e: number): number =>
        decaySubdivisionSharpness(topology.edgeSharpness[e]!),
      ),
    };
    while (ring.sharpness.some((s: number): boolean => s > 0 && s < 10))
      ring = stepSubdivisionRing(ring);
    const limit: ILimitSubdivisionLevelLimit = readSubdivisionRingLimit(
      ring,
      v,
      basisOf,
    );
    for (let axis: number = 0; axis < 3; ++axis)
      positions[v * 3 + axis] = limit.position[axis]!;
    const base: number = normals.length / 3;
    for (const normal of limit.normals) normals.push(...normal);
    corners.forEach((c: number, i: number): void => {
      cornerNormals[c] = base + limit.sectors[i]!;
    });
  }
  return { positions, normals, cornerNormals };
}
