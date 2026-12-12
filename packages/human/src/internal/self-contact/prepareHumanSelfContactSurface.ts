import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMeshCrossingQuery,
} from "@automovie/engine";
import type {
  IAutoMovieMeshSelfContact,
  IAutoMovieMeshSelfCrossingOptions,
} from "@automovie/interface";

import type { IHumanContactAccumulator } from "./IHumanContactAccumulator";
import type { IHumanSelfContactMeasurement } from "./IHumanSelfContactMeasurement";
import type { IHumanSelfContactPair } from "./IHumanSelfContactPair";
import type { IHumanSelfContactSurface } from "./IHumanSelfContactSurface";
import type { IHumanSelfContactSurfaceQuery } from "./IHumanSelfContactSurfaceQuery";
import { prepareHumanSelfContactDepth } from "./prepareHumanSelfContactDepth";

/**
 * Prepare self-contact over a rest surface split into regions, measured per
 * pose.
 *
 * The engine's self crossing query is built once over the rest surface and
 * refitted per pose; it skips triangles that share a vertex or a physical
 * vertex. Each crossing and each pair of triangles facing each other within
 * `AutoMovieEngineFilmTolerance.REFINEMENT` falls to the pair of its
 * triangles' regions: crossings count there with the area of their distinct
 * triangles, and contact area is half the area of the distinct triangles
 * crossing or facing, one side's worth of both.
 */
export function prepareHumanSelfContactSurface(
  surface: IHumanSelfContactSurface,
): IHumanSelfContactSurfaceQuery {
  const vertexCount: number = surface.positions.length / 3;
  if (surface.vertexRegions.length !== vertexCount)
    throw new Error("Self-contact needs one region per vertex.");
  const indices: Int32Array = Int32Array.from(surface.indices);
  const triangleCount: number = indices.length / 3;
  const regionCount: number = surface.regions.length;

  // A triangle belongs to the region most of its corners hold, else its first
  // corner's.
  const triangleRegions: Int32Array = new Int32Array(triangleCount);
  for (let t: number = 0; t < triangleCount; ++t) {
    const a: number = surface.vertexRegions[indices[3 * t]!]!;
    const b: number = surface.vertexRegions[indices[3 * t + 1]!]!;
    const c: number = surface.vertexRegions[indices[3 * t + 2]!]!;
    triangleRegions[t] = a === b || a === c ? a : b === c ? b : a;
  }
  const regionSizes: Int32Array = new Int32Array(regionCount);
  for (const region of triangleRegions)
    regionSizes[region] = regionSizes[region]! + 1;
  const regionTriangles: Int32Array[] = Array.from(
    regionSizes,
    (size: number): Int32Array => new Int32Array(size),
  );
  regionSizes.fill(0);
  triangleRegions.forEach((region: number, t: number): void => {
    regionTriangles[region]![regionSizes[region]!] = t;
    regionSizes[region] = regionSizes[region]! + 1;
  });

  // Vertices sharing a physical source are one point: the first stands for
  // the rest, and the pockets flood across seams through it.
  const representatives: Int32Array = new Int32Array(vertexCount);
  const regionalCopies: Map<number, Map<number, number>> = new Map();
  const firstOfSource: Map<string, number> = new Map();
  for (let v: number = 0; v < vertexCount; ++v) {
    const id: number | null | undefined =
      surface.physicalVertices?.vertices[v];
    if (id === null || id === undefined) {
      representatives[v] = v;
      continue;
    }
    const source = surface.physicalVertices!.sources[id]!;
    const key: string = `${source.domain}\u0000${source.id}`;
    const first: number | undefined = firstOfSource.get(key);
    if (first === undefined) firstOfSource.set(key, v);
    representatives[v] = first ?? v;
    if (first === undefined) continue;
    const region: number = surface.vertexRegions[v]!;
    if (surface.vertexRegions[first] === region) continue;
    let copies: Map<number, number> | undefined = regionalCopies.get(first);
    if (copies === undefined) {
      copies = new Map();
      regionalCopies.set(first, copies);
    }
    if (!copies.has(region)) copies.set(region, v);
  }
  const degrees: Int32Array = new Int32Array(vertexCount + 1);
  for (let t: number = 0; t < triangleCount; ++t)
    for (let corner: number = 0; corner < 3; ++corner) {
      const slot: number = representatives[indices[3 * t + corner]!]! + 1;
      degrees[slot] = degrees[slot]! + 1;
    }
  for (let v: number = 0; v < vertexCount; ++v)
    degrees[v + 1] = degrees[v + 1]! + degrees[v]!;
  // A corner identifies both neighbours and its incident region. The same
  // fan serves the pocket walk and the closest feature's boundary test.
  const offsets: Int32Array = degrees;
  const corners: Int32Array = new Int32Array(offsets[vertexCount]!);
  const filled: Int32Array = offsets.slice(0, vertexCount);
  for (let t: number = 0; t < triangleCount; ++t)
    for (let corner: number = 0; corner < 3; ++corner) {
      const v: number = representatives[indices[3 * t + corner]!]!;
      const at: number = filled[v]!;
      corners[at] = 3 * t + corner;
      filled[v] = at + 1;
    }

  const contact: (
    positions: ArrayLike<number>,
    options?: IAutoMovieMeshSelfCrossingOptions,
  ) => IAutoMovieMeshSelfContact = AutoMovieEngineMeshCrossingQuery.prepareSelf(
    {
      positions: Array.from(surface.positions),
      normals: null,
      uvs: null,
      indices: Array.from(indices),
      skin: null,
      ...(surface.physicalVertices === undefined
        ? {}
        : { physicalVertices: surface.physicalVertices }),
    },
  );
  const bindDepth: ReturnType<typeof prepareHumanSelfContactDepth> =
    prepareHumanSelfContactDepth({
      indices,
      triangleRegions,
      vertexRegions: surface.vertexRegions,
      representatives,
      regionalCopies,
      offsets,
      corners,
      regionTriangles,
    });

  function area(positions: ArrayLike<number>, t: number): number {
    const a: number = 3 * indices[3 * t]!;
    const b: number = 3 * indices[3 * t + 1]!;
    const c: number = 3 * indices[3 * t + 2]!;
    const ux: number = positions[b]! - positions[a]!;
    const uy: number = positions[b + 1]! - positions[a + 1]!;
    const uz: number = positions[b + 2]! - positions[a + 2]!;
    const vx: number = positions[c]! - positions[a]!;
    const vy: number = positions[c + 1]! - positions[a + 1]!;
    const vz: number = positions[c + 2]! - positions[a + 2]!;
    return (
      Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2
    );
  }

  return {
    regions: surface.regions,
    indices,
    triangleRegions,
    measure: (positions: ArrayLike<number>): IHumanSelfContactMeasurement => {
      const start: number = performance.now();
      if (positions.length !== 3 * vertexCount)
        throw new Error("Self-contact needs the prepared surface's vertex count.");
      const pairs: Map<number, IHumanContactAccumulator> = new Map();
      function accumulator(t: number, o: number): IHumanContactAccumulator {
        const a: number = triangleRegions[t]!;
        const b: number = triangleRegions[o]!;
        const low: number = Math.min(a, b);
        const high: number = Math.max(a, b);
        const key: number = low * regionCount + high;
        let entry: IHumanContactAccumulator | undefined = pairs.get(key);
        if (entry === undefined) {
          entry = {
            low,
            high,
            crossings: [],
            crossing: new Set(),
            touching: new Set(),
          };
          pairs.set(key, entry);
        }
        return entry;
      }
      // A triangle contributes its area once per region pair, even when
      // millions of nearby pairs share the same small patch of skin.
      const found: IAutoMovieMeshSelfContact = contact(positions, {
        margin: AutoMovieEngineFilmTolerance.REFINEMENT,
        onFacing: (triangle: number, other: number): void => {
          accumulator(triangle, other).touching.add(triangle).add(other);
        },
      });
      for (const crossing of found.crossings) {
        const pair: IHumanContactAccumulator = accumulator(crossing.triangle, crossing.other);
        // Crossings of two regions list the lower region's triangle first.
        if (triangleRegions[crossing.triangle] === pair.low)
          pair.crossings.push(crossing.triangle, crossing.other);
        else pair.crossings.push(crossing.other, crossing.triangle);
        pair.crossing.add(crossing.triangle).add(crossing.other);
        pair.touching.add(crossing.triangle).add(crossing.other);
      }
      function sum(triangles: Iterable<number>): number {
        let total: number = 0;
        for (const t of triangles) total += area(positions, t);
        return total;
      }
      const depthOf: ReturnType<typeof bindDepth> = bindDepth(positions);
      const measured: IHumanSelfContactPair[] = [...pairs.values()]
        .sort(
          (x: IHumanContactAccumulator, y: IHumanContactAccumulator): number =>
            x.low - y.low || x.high - y.high,
        )
        .map(
          (pair: IHumanContactAccumulator): IHumanSelfContactPair => ({
            regions: [surface.regions[pair.low]!, surface.regions[pair.high]!],
            crossings: pair.crossings.length / 2,
            crossingArea: sum(pair.crossing),
            ...depthOf(pair.low, pair.high, pair.crossings),
            contactArea: sum(pair.touching) / 2,
            triangles: [...pair.crossing].sort(
              (x: number, y: number): number => x - y,
            ),
          }),
        );
      return { pairs: measured, milliseconds: performance.now() - start };
    },
  };
}
