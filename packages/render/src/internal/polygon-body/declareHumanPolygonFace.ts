import type * as THREE from "three";

import type { AutoMovieRenderCollisionSource } from "../../scene/AutoMovieRenderCollisionSource";
import { bindCollisionJointedBody } from "../collision-inspection/bindCollisionJointedBody";
import { readCollisionJointedBody } from "../collision-inspection/readCollisionJointedBody";

/** Replace the fitted face joins and preserve every other declared join. */
export function declareHumanPolygonFace(
  root: THREE.Object3D,
  head: THREE.Mesh,
  face: THREE.Group,
  previous: THREE.Group | undefined,
): void {
  const body: AutoMovieRenderCollisionSource.IJointedBody | undefined =
    readCollisionJointedBody(root);
  const parts: THREE.Object3D[] = (body?.parts ?? []).filter(
    (part: THREE.Object3D): boolean => previous === undefined || part.parent !== previous,
  );
  const newMarks: Map<string, THREE.Object3D> = new Map(
    face.children.map((mark: THREE.Object3D): [string, THREE.Object3D] => [mark.name, mark]),
  );
  const exclusions: (readonly [THREE.Object3D, THREE.Object3D])[] = [];
  for (const [a, b] of body?.exclusions ?? []) {
    const oldA: boolean = previous !== undefined && a.parent === previous;
    const oldB: boolean = previous !== undefined && b.parent === previous;
    if ((oldA && (oldB || b === head)) || (oldB && a === head)) continue;
    const first: THREE.Object3D | undefined = oldA ? newMarks.get(a.name) : a;
    const second: THREE.Object3D | undefined = oldB ? newMarks.get(b.name) : b;
    if (first !== undefined && second !== undefined) exclusions.push([first, second]);
  }
  if (!parts.includes(head)) parts.push(head);
  for (const [index, mark] of face.children.entries()) {
    parts.push(mark);
    exclusions.push([head, mark]);
    for (let other: number = 0; other < index; ++other)
      exclusions.push([face.children[other]!, mark]);
  }
  bindCollisionJointedBody(root, {
    parts,
    exclusions,
    give: body?.give ?? 0,
  });
}
