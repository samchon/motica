import * as THREE from "three";

import { ASSEMBLY } from "./ASSEMBLY";
import type { IAssemblyGroup } from "./IAssemblyGroup";
import type { IAssemblyPart } from "./IAssemblyPart";
import type { IBoundAssemblyPart } from "./IBoundAssemblyPart";
import { recordedPartsByUuid } from "./recordedPartsByUuid";
import { readBoundAssemblyParts } from "./readBoundAssemblyParts";

/**
 * Group built parts by root-relative rigid motion in original part order.
 *
 * Update world matrices before reading. Missing parts invalidate the assembly.
 * MuJoCo uses `body_weldid` in `filterBodyPair`, revision `da8449a12f4c`,
 * `src/engine/engine_collision_driver.c:517-523`.
 */
export function readCollisionAssemblyGroups(
  root: THREE.Object3D,
): readonly ReadonlySet<THREE.Object3D>[] | undefined {
  const record: readonly IAssemblyPart[] | undefined =
    root.userData[ASSEMBLY];
  if (record === undefined) return undefined;
  const bound: readonly IBoundAssemblyPart[] | undefined =
    readBoundAssemblyParts(root, record);
  const byUuid: ReadonlyMap<string, THREE.Object3D> | undefined =
    bound === undefined ? recordedPartsByUuid(root) : undefined;
  const inverse: THREE.Matrix4 = root.matrixWorld.clone().invert();
  const current: THREE.Matrix4 = new THREE.Matrix4();
  const fallbackBuilt: THREE.Matrix4 | undefined =
    bound === undefined ? new THREE.Matrix4() : undefined;
  const motion: THREE.Matrix4 = new THREE.Matrix4();
  const groups: IAssemblyGroup[] = [];
  for (let i: number = 0; i < record.length; ++i) {
    const entry: IAssemblyPart = record[i]!;
    const member: IBoundAssemblyPart | undefined = bound?.[i];
    const part: THREE.Object3D | undefined =
      member?.part ?? byUuid?.get(entry.uuid);
    if (part === undefined) return undefined;
    current.multiplyMatrices(inverse, part.matrixWorld);
    motion.multiplyMatrices(
      current,
      member?.inverseBuilt ?? fallbackBuilt!.fromArray(entry.built).invert(),
    );
    const moved: readonly number[] = motion.elements;
    let group: IAssemblyGroup | undefined = groups.find(
      (g: IAssemblyGroup): boolean =>
        g.motion.every(
          (value: number, index: number): boolean =>
            Math.abs(value - moved[index]!) <=
            2 ** -20 * Math.max(1, Math.abs(value), Math.abs(moved[index]!)),
        ),
    );
    if (group === undefined)
      groups.push((group = { motion: [...moved], parts: new Set() }));
    group.parts.add(part);
  }
  return groups.map(
    (g: IAssemblyGroup): ReadonlySet<THREE.Object3D> => g.parts,
  );
}
