import type { IAutoMovieMesh } from "@automovie/interface";
import type * as THREE from "three";

import { readGeometryPhysicalVertices } from "../internal/scene-assembly/readGeometryPhysicalVertices";
import { writeOwnedGeometryPhysicalVertices } from "../internal/scene-assembly/writeOwnedGeometryPhysicalVertices";

/**
 * Owned physical source correspondence on generated geometry, or readonly
 * source-pair decoding on an already-loaded static glTF geometry. Neither path
 * changes vertex attributes, opaque source IDs, null position-welded entries
 * or caller-owned imported records. Identity is not an anatomical
 * certification.
 */
export class AutoMovieRenderGeometryPhysicalVertices {
  /**
   * Read an owned table, returning absence for a geometry without one, whose
   * vertices are all position-derived.
   * Present malformed/orphan wire data refuses instead of inferring identity.
   * glTF accessors may be interleaved: getters read the declared components,
   * whereas their backing array includes unrelated attributes and padding.
   */
  public static read(
    geometry: THREE.BufferGeometry,
  ): IAutoMovieMesh["physicalVertices"] {
    return readGeometryPhysicalVertices(geometry);
  }

  /**
   * Replace metadata on generated viewer-owned geometry after candidate
   * admission. Absence removes the prior table; explicit all-null remains.
   * Imported wire records refuse writes rather than changing caller state.
   * Validation belongs before the caller's atomic buffer publication.
   */
  public static writeOwned(
    geometry: THREE.BufferGeometry,
    metadata: IAutoMovieMesh["physicalVertices"],
  ): void {
    writeOwnedGeometryPhysicalVertices(geometry, metadata);
  }
}
