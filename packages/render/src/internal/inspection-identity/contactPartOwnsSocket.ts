import type { Bone, Object3D } from "three";

import { isBone } from "../three-kinds/isBone";
import { isSkinnedMesh } from "../three-kinds/isSkinnedMesh";
import { POLYGON_CONTACT_PARTS } from "./POLYGON_CONTACT_PARTS";

/** Prove that the bound socket is on the given rendered part or skin joints. */
export function contactPartOwnsSocket(
  part: Object3D,
  socket: Object3D,
  joints: readonly string[] | undefined,
): boolean {
  function mountedOn(node: Object3D, owner: Object3D): boolean {
    for (let current: Object3D | null = node; current !== null; current = current.parent)
      if (current === owner) return true;
    return false;
  }
  if (!isSkinnedMesh(part)) {
    const carrier: Object3D | null = part.parent;
    return mountedOn(socket, part) ||
      (carrier !== null && POLYGON_CONTACT_PARTS.get(carrier) === part && mountedOn(socket, carrier));
  }
  if (joints === undefined || joints.length === 0) return false;
  const bones: readonly Bone[] | undefined = part.skeleton?.bones;
  if (bones === undefined) return false;
  for (let owner: Object3D | null = socket; owner !== null; owner = owner.parent)
    if (isBone(owner) && bones.includes(owner)) {
      const root: Bone = owner;
      return joints.every((name: string): boolean => {
        const matches: Bone[] = bones.filter((bone: Bone): boolean => bone.name === name);
        return matches.length === 1 && mountedOn(matches[0]!, root);
      });
    }
  return false;
}
