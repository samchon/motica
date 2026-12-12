import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import type { AutoMovieRenderCollisionSource } from "../../scene/AutoMovieRenderCollisionSource";
import { ASSEMBLY } from "./ASSEMBLY";
import { bindCollisionAssembly } from "./bindCollisionAssembly";
import { buildCollisionAssemblySource } from "./buildCollisionAssemblySource";

function built(): { root: THREE.Group; parts: [THREE.Mesh, THREE.Mesh] } {
  const root: THREE.Group = new THREE.Group();
  const parts: [THREE.Mesh, THREE.Mesh] = [new THREE.Mesh(), new THREE.Mesh()];
  parts[1].position.set(0, 1, 0);
  root.add(...parts);
  bindCollisionAssembly(root, parts);
  return { root, parts };
}

describe("buildCollisionAssemblySource", (): void => {
  test("pairs each recorded part with its built placement and keeps the record's identity", (): void => {
    const { root, parts } = built();
    parts[1].position.set(9, 9, 9);
    const source: AutoMovieRenderCollisionSource.IAssemblyBuilt | undefined = buildCollisionAssemblySource(root);
    assert.ok(source !== undefined);
    assert.equal(source.record, root.userData[ASSEMBLY]);
    assert.deepEqual(
      source.parts.map((entry): THREE.Object3D => entry.part),
      parts,
    );
    // The placement is the one recorded at build, not the part's current one.
    assert.deepEqual(
      source.parts.map((entry) => entry.built.toArray()),
      [new THREE.Matrix4().toArray(), new THREE.Matrix4().makeTranslation(0, 1, 0).toArray()],
    );
  });

  test("resolves a restored record by uuid", (): void => {
    const { root, parts } = built();
    root.userData[ASSEMBLY] = JSON.parse(JSON.stringify(root.userData[ASSEMBLY]));
    assert.deepEqual(
      buildCollisionAssemblySource(root)?.parts.map((entry): THREE.Object3D => entry.part),
      parts,
    );
  });

  test("resolves a clone's own parts through the uuids stamped at binding", (): void => {
    const { root } = built();
    const clone: THREE.Group = root.clone();
    assert.deepEqual(
      buildCollisionAssemblySource(clone)?.parts.map((entry): THREE.Object3D => entry.part),
      clone.children,
    );
  });

  test("reads nothing for an unbuilt root or once a recorded part is missing", (): void => {
    assert.equal(buildCollisionAssemblySource(new THREE.Group()), undefined);
    const { root, parts } = built();
    parts[0].removeFromParent();
    assert.equal(buildCollisionAssemblySource(root), undefined);
  });
});
