import * as THREE from "three";

import type { AutoMovieRenderCollisionSource } from "../../scene/AutoMovieRenderCollisionSource";
import { isMesh } from "../three-kinds/isMesh";
import type { IJointedRecord } from "./IJointedRecord";
import { JOINTED } from "./JOINTED";
import { JOINTED_BINDINGS } from "./JOINTED_BINDINGS";
import { RECORDED_PART } from "./RECORDED_PART";
import { bindCollisionGeometry } from "./bindCollisionGeometry";

/**
 * Record drawn parts and the owner's self-contact policy.
 *
 * Skip excluded pairs and allow other internal pairs up to `give`. Each part
 * is stamped with its uuid, so a clone of the body resolves its own copies of
 * the parts and keeps the same exclusions.
 *
 * See MuJoCo `filterBodyPair` at `da8449a` in
 * `src/engine/engine_collision_driver.c:514-557` and Bullet's
 * `btMultiBodyLinkCollider::checkCollideWithOverride` at `d3afe76` in
 * `btMultiBodyLinkCollider.h:74-131`.
 */
export function bindCollisionJointedBody(
  root: THREE.Object3D,
  body: AutoMovieRenderCollisionSource.IJointedBody,
): void {
  const index: Map<THREE.Object3D, number> = new Map(
    body.parts.map(
      (part: THREE.Object3D, i: number): [THREE.Object3D, number] => [part, i],
    ),
  );
  const record: IJointedRecord = {
    parts: body.parts.map((part: THREE.Object3D): string => part.uuid),
    exclusions: body.exclusions.map(
      ([a, b]: readonly [THREE.Object3D, THREE.Object3D]): [
        number,
        number,
      ] => {
        const i: number | undefined = index.get(a);
        const j: number | undefined = index.get(b);
        if (i === undefined || j === undefined)
          throw new Error(
            "A jointed body's excluded pair names a part it does not list",
          );
        return [i, j];
      },
    ),
    give: body.give,
  };
  for (const part of body.parts) {
    if (isMesh(part)) bindCollisionGeometry(part.geometry);
    part.userData[RECORDED_PART] = part.uuid;
  }
  root.userData[JOINTED] = record;
  JOINTED_BINDINGS.set(root, {
    record,
    parts: [...body.parts],
    exclusions: body.exclusions.map(
      ([a, b]: readonly [THREE.Object3D, THREE.Object3D]): readonly [
        THREE.Object3D,
        THREE.Object3D,
      ] => [a, b],
    ),
  });
}
