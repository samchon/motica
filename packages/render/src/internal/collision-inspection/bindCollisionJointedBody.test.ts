import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import type { IJointedRecord } from "./IJointedRecord";
import { JOINTED } from "./JOINTED";
import { RECORDED_PART } from "./RECORDED_PART";
import { TOPOLOGY } from "./TOPOLOGY";
import { bindCollisionJointedBody } from "./bindCollisionJointedBody";

describe("bindCollisionJointedBody", (): void => {
  test("records parts by uuid, exclusions by part index and the body's give", (): void => {
    const root: THREE.Group = new THREE.Group();
    const thigh: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry());
    const shin: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry());
    const foot: THREE.Object3D = new THREE.Object3D();
    bindCollisionJointedBody(root, { parts: [thigh, shin, foot], exclusions: [[shin, thigh], [shin, foot]], give: 0.003 });
    const record: IJointedRecord = root.userData[JOINTED];
    assert.deepEqual(record, {
      parts: [thigh.uuid, shin.uuid, foot.uuid],
      exclusions: [
        [1, 0],
        [1, 2],
      ],
      give: 0.003,
    });
    assert.deepEqual(
      [thigh, shin, foot].map((part: THREE.Object3D): unknown => part.userData[RECORDED_PART]),
      [thigh.uuid, shin.uuid, foot.uuid],
    );
    assert.equal(typeof Reflect.get(thigh.geometry, TOPOLOGY), "function");
    assert.equal(typeof Reflect.get(shin.geometry, TOPOLOGY), "function");
  });

  test("refuses an excluded pair naming a part the body does not list, and records nothing", (): void => {
    const root: THREE.Group = new THREE.Group();
    const part: THREE.Mesh = new THREE.Mesh();
    assert.throws(
      () => bindCollisionJointedBody(root, { parts: [part], exclusions: [[part, new THREE.Mesh()]], give: 0 }),
      /A jointed body's excluded pair names a part it does not list/,
    );
    assert.equal(JOINTED in root.userData, false);
  });
});
