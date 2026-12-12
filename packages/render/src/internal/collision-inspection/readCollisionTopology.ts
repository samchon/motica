import * as THREE from "three";

import type { IBoundGeometry } from "./IBoundGeometry";
import type { ICollisionTopology } from "./ICollisionTopology";
import type { ITopologyInput } from "./ITopologyInput";
import { TOPOLOGY } from "./TOPOLOGY";
import { extract } from "./extract";
import { readTopologyInput } from "./readTopologyInput";

/**
 * Read the drawn triangles, local bounds and closure of the current geometry.
 * A producer binding reuses the latest reading until its buffers, versions
 * or draw range change.
 */
export function readCollisionTopology(
  geometry: THREE.BufferGeometry,
): ICollisionTopology | null {
  const bound: IBoundGeometry = geometry;
  const read: IBoundGeometry[typeof TOPOLOGY] = bound[TOPOLOGY];
  if (read !== undefined) return read();
  const input: ITopologyInput | null = readTopologyInput(geometry);
  return input === null ? null : extract(input);
}
