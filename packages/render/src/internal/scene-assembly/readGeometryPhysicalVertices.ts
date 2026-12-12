import type { IAutoMovieMesh } from "@automovie/interface";
import type * as THREE from "three";

import { copyGeometryPhysicalVertices } from "./copyGeometryPhysicalVertices";
import { readPhysicalVertexMetadata } from "./readPhysicalVertexMetadata";
import { validateGeometryPhysicalVertices } from "./validateGeometryPhysicalVertices";

/**
 * Read a geometry's owned physical-vertex table as a validated copy.
 *
 * A geometry without a table, whose vertices are all position-derived,
 * returns absence. Present malformed or orphan wire data refuses instead of
 * inferring identity.
 */
export function readGeometryPhysicalVertices(
  geometry: THREE.BufferGeometry,
): IAutoMovieMesh["physicalVertices"] {
  const input: IAutoMovieMesh["physicalVertices"] =
    readPhysicalVertexMetadata(geometry);
  if (input === undefined) return undefined;
  const result: NonNullable<IAutoMovieMesh["physicalVertices"]> =
    copyGeometryPhysicalVertices(input);
  validateGeometryPhysicalVertices(geometry, result);
  return result;
}
