import * as THREE from "three";

import type { AutoMovieRenderCollisionSource } from "../../scene/AutoMovieRenderCollisionSource";
import { ASSEMBLY } from "./ASSEMBLY";
import type { IAssemblyPart } from "./IAssemblyPart";
import type { IBoundAssemblyPart } from "./IBoundAssemblyPart";
import { recordedPartsByUuid } from "./recordedPartsByUuid";
import { readBoundAssemblyParts } from "./readBoundAssemblyParts";

/**
 * Read original placements for a bound assembly.
 *
 * Preserve record identity until rebinding. Return undefined when a recorded
 * part is missing or the root was never bound.
 */
export function buildCollisionAssemblySource(
  root: THREE.Object3D,
): AutoMovieRenderCollisionSource.IAssemblyBuilt | undefined {
  const record: readonly IAssemblyPart[] | undefined =
    root.userData[ASSEMBLY];
  if (record === undefined) return undefined;
  const bound: readonly IBoundAssemblyPart[] | undefined =
    readBoundAssemblyParts(root, record);
  const byUuid: ReadonlyMap<string, THREE.Object3D> | undefined =
    bound === undefined ? recordedPartsByUuid(root) : undefined;
  const parts: AutoMovieRenderCollisionSource.IAssemblyBuilt["parts"][number][] = [];
  for (let i: number = 0; i < record.length; ++i) {
    const entry: IAssemblyPart = record[i]!;
    const part: THREE.Object3D | undefined =
      bound?.[i]?.part ?? byUuid?.get(entry.uuid);
    if (part === undefined) return undefined;
    parts.push({ part, built: new THREE.Matrix4().fromArray(entry.built) });
  }
  return { record, parts };
}
