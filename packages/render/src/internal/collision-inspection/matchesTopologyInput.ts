import * as THREE from "three";

import { isInterleavedBufferAttribute } from "../three-kinds/isInterleavedBufferAttribute";
import type { ITopologyInput } from "./ITopologyInput";

/**
 * Whether `readTopologyInput(geometry)` would equal `before` field by field,
 * read in place without building the record.
 *
 * A `null` record matches a geometry without positions.
 */
export function matchesTopologyInput(
  before: ITopologyInput | null,
  geometry: THREE.BufferGeometry,
): boolean {
  const positions:
    | THREE.BufferAttribute
    | THREE.InterleavedBufferAttribute
    | undefined = geometry.getAttribute("position");
  if (positions === undefined) return before === null;
  if (before === null) return false;
  const index: THREE.BufferAttribute | null = geometry.getIndex();
  const interleaved: THREE.InterleavedBufferAttribute | undefined =
    isInterleavedBufferAttribute(positions) ? positions : undefined;
  return (
    before.positions === positions &&
    before.positionArray === positions.array &&
    before.positionsVersion ===
      (interleaved?.data.version ??
        (positions as THREE.BufferAttribute).version) &&
    before.positionStride === interleaved?.data.stride &&
    before.positionOffset === interleaved?.offset &&
    before.positionCount === positions.count &&
    before.positionItemSize === positions.itemSize &&
    before.positionNormalized === positions.normalized &&
    before.index === index &&
    before.indexArray === index?.array &&
    before.indexVersion === index?.version &&
    before.indexCount === index?.count &&
    before.indexItemSize === index?.itemSize &&
    before.indexNormalized === index?.normalized &&
    before.start === geometry.drawRange.start &&
    before.count === geometry.drawRange.count
  );
}
