import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import type { AutoMovieRenderCollisionSource } from "../../scene/AutoMovieRenderCollisionSource";
import { bindCollisionJointedBody } from "../collision-inspection/bindCollisionJointedBody";
import { readCollisionJointedBody } from "../collision-inspection/readCollisionJointedBody";
import { declareHumanPolygonFace } from "./declareHumanPolygonFace";

function face(): [THREE.Group, THREE.Object3D[]] {
  const group: THREE.Group = new THREE.Group();
  const marks: THREE.Object3D[] = ["nose", "eye.left", "eye.right", "pupil.left", "pupil.right", "brow.left", "mouth.open"].map((name: string): THREE.Object3D => {
    const mark: THREE.Mesh = new THREE.Mesh();
    mark.name = `human.cartoon.${name}`;
    group.add(mark);
    return mark;
  });
  return [group, marks];
}

describe("declareHumanPolygonFace", (): void => {
  test("adds every fitted face mark to the head's jointed body and excludes its decorative joins", (): void => {
    const root: THREE.Group = new THREE.Group();
    const head: THREE.Mesh = new THREE.Mesh();
    const [group, marks] = face();
    root.add(head);
    head.add(group);
    declareHumanPolygonFace(root, head, group, undefined);
    const body: AutoMovieRenderCollisionSource.IJointedBody | undefined = readCollisionJointedBody(root);
    assert.ok(body !== undefined);
    const joined: THREE.Object3D[] = [head, ...marks];
    assert.deepEqual(body.parts, joined);
    assert.equal(body.exclusions.length, joined.length * (joined.length - 1) / 2);
    for (const [index, first] of joined.entries())
      for (const second of joined.slice(index + 1))
        assert.ok(body.exclusions.some(([a, b]): boolean =>
          (a === first && b === second) || (a === second && b === first),
        ), `${first.name} / ${second.name}`);
    assert.equal(body.give, 0);
  });

  test("extends an existing body's parts, exclusions and give", (): void => {
    const root: THREE.Group = new THREE.Group();
    const head: THREE.Mesh = new THREE.Mesh();
    const chest: THREE.Mesh = new THREE.Mesh();
    const [group, marks] = face();
    root.add(head, chest);
    head.add(group);
    bindCollisionJointedBody(root, { parts: [head, chest], exclusions: [[head, chest]], give: 0.004 });
    declareHumanPolygonFace(root, head, group, undefined);
    const body: AutoMovieRenderCollisionSource.IJointedBody | undefined = readCollisionJointedBody(root);
    assert.deepEqual(body?.parts, [head, chest, ...marks]);
    assert.deepEqual(body?.exclusions[0], [head, chest]);
    assert.equal(body?.give, 0.004);
    assert.equal(body?.exclusions.filter(([a, b]): boolean => a === chest || b === chest).length, 1);
  });
});
