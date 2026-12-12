import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanSkinInstance,
  IAutoMovieMesh,
  IAutoMovieMeshPhysicalVertices,
} from "@automovie/interface";

import { HUMAN_MOUTH_LINING_OWNERS } from "../skin-rig/HUMAN_MOUTH_LINING_OWNERS";
import type { IHumanSelfContact } from "./IHumanSelfContact";
import type { IHumanSelfContactSurfaceQuery } from "./IHumanSelfContactSurfaceQuery";
import { prepareHumanSelfContactSurface } from "./prepareHumanSelfContactSurface";
import { readHumanSelfContactRegions } from "./readHumanSelfContactRegions";

/**
 * Prepare self-contact over a prepared Human skin: its body skin, then its eye
 * globes and its mouth parts, as one surface split into regions.
 *
 * The rest surface is read from a rest instance, where every part sits as the
 * viewer draws it. Measurement belongs to tests and captures; the render never
 * runs it.
 */
export function prepareHumanSelfContact(
  prepared: IAutoMovieHumanPreparedSkin,
): IHumanSelfContact {
  const body: IAutoMovieMesh = prepared.bodyMesh;
  if (body.skin === null || body.skin === undefined)
    throw new Error("Self-contact needs the prepared body's skin.");
  const parts: { name: string; mesh: IAutoMovieMesh }[] = [
    ...prepared.eyeMeshes,
    ...prepared.mouthMeshes,
  ].map((part) => ({ name: part.name, mesh: part.mesh }));
  const bodyCount: number = body.positions.length / 3;
  const vertexCount: number = parts.reduce(
    (sum: number, part): number => sum + part.mesh.positions.length / 3,
    bodyCount,
  );

  const place = (instance: IAutoMovieHumanSkinInstance): Float64Array => {
    const positions: Float64Array = new Float64Array(3 * vertexCount);
    positions.set(instance.positions(), 0);
    let at: number = 3 * bodyCount;
    for (const part of parts) {
      positions.set(instance.partPositions(part.name), at);
      at += part.mesh.positions.length;
    }
    return positions;
  };

  const rest: IAutoMovieHumanSkinInstance = prepared.instantiate();
  const positions: Float64Array = place(rest);
  rest.dispose();
  // A mesh without indices lists its triangles as consecutive vertex triples.
  const triangles = (mesh: IAutoMovieMesh): ArrayLike<number> =>
    mesh.indices ??
    Int32Array.from(
      { length: mesh.positions.length / 3 },
      (_, v: number): number => v,
    );
  const pieces: ArrayLike<number>[] = [
    body,
    ...parts.map((part) => part.mesh),
  ].map(triangles);
  const indices: Int32Array = new Int32Array(
    pieces.reduce(
      (sum: number, piece: ArrayLike<number>): number => sum + piece.length,
      0,
    ),
  );
  let triangleAt: number = 0;
  let vertexAt: number = 0;
  pieces.forEach((piece: ArrayLike<number>, at: number): void => {
    for (let k: number = 0; k < piece.length; ++k)
      indices[triangleAt++] = piece[k]! + vertexAt;
    vertexAt += (at === 0 ? body : parts[at - 1]!.mesh).positions.length / 3;
  });
  // The parts weld by position alone; a body vertex keeps its seam source.
  const physicalVertices: IAutoMovieMeshPhysicalVertices | undefined =
    body.physicalVertices === undefined
      ? undefined
      : {
          sources: body.physicalVertices.sources,
          vertices: [
            ...body.physicalVertices.vertices,
            ...new Array<null>(vertexCount - bodyCount).fill(null),
          ],
        };
  const { regions, vertexRegions } = readHumanSelfContactRegions({
    skin: body.skin,
    helpers: prepared.skeleton.helpers,
    owners: prepared.owners,
    coordinates: prepared.coordinates,
    lining: HUMAN_MOUTH_LINING_OWNERS,
    parts: parts.map((part) => ({
      name: part.name,
      vertexCount: part.mesh.positions.length / 3,
    })),
  });
  const surface: IHumanSelfContactSurfaceQuery = prepareHumanSelfContactSurface(
    {
      positions,
      indices,
      ...(physicalVertices === undefined ? {} : { physicalVertices }),
      regions,
      vertexRegions,
    },
  );
  return {
    ...surface,
    parts: parts.map((part): string => part.name),
    place,
  };
}
