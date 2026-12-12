import * as THREE from "three";

import type { AutoMovieRenderCollisionSource } from "../../scene/AutoMovieRenderCollisionSource";
import { isMesh } from "../three-kinds/isMesh";
import { ASSEMBLY } from "./ASSEMBLY";
import { ASSEMBLY_BINDINGS } from "./ASSEMBLY_BINDINGS";
import { ASSEMBLY_CONTACTS } from "./ASSEMBLY_CONTACTS";
import { RECORDED_PART } from "./RECORDED_PART";
import type { IAssemblyPart } from "./IAssemblyPart";
import type { IBoundAssemblyPart } from "./IBoundAssemblyPart";
import { bindCollisionGeometry } from "./bindCollisionGeometry";
import { readAssemblyContacts } from "./readAssemblyContacts";

/**
 * Record part placements relative to the root as built, stamping each part
 * with its uuid so a clone of the assembly resolves its own copies.
 */
export function bindCollisionAssembly(
  root: THREE.Object3D,
  parts: Iterable<THREE.Object3D>,
): void {
  root.updateWorldMatrix(true, true);
  const inverse: THREE.Matrix4 = root.matrixWorld.clone().invert();
  const record: IAssemblyPart[] = [];
  const built: AutoMovieRenderCollisionSource.IAssemblyBuilt["parts"][number][] = [];
  const members: IBoundAssemblyPart[] = [];
  for (const part of parts) {
    if (isMesh(part)) bindCollisionGeometry(part.geometry);
    part.userData[RECORDED_PART] = part.uuid;
    const placement: THREE.Matrix4 = inverse.clone().multiply(part.matrixWorld);
    const entry: IAssemblyPart = {
      uuid: part.uuid,
      built: placement.toArray(),
    };
    record.push(entry);
    built.push({ part, built: placement });
    members.push({ entry, part, inverseBuilt: placement.clone().invert() });
  }
  Object.defineProperty(record, ASSEMBLY_CONTACTS, {
    value: built.length > 1
      ? readAssemblyContacts({ record, parts: built })
      : new Set<string>(),
  });
  root.userData[ASSEMBLY] = record;
  ASSEMBLY_BINDINGS.set(root, { record, members });
}
