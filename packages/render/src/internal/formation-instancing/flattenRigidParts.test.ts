import assert from "node:assert/strict";
import { test } from "vitest";
import * as THREE from "three";

import { flattenRigidParts } from "./flattenRigidParts";

test("merges world-rest clones with part indices, filled colour and relief, and retires them", () => {
  const retired: THREE.BufferGeometry[] = [];
  class ObservedGeometry extends THREE.BufferGeometry {
    public constructor() {
      super();
      this.addEventListener("dispose", (): void => {
        retired.push(this);
      });
    }
  }

  const positions: readonly number[] = [0, 0, 0, 1, 0, 0, 0, 1, 0];
  function triangle(
    x: number,
  ): THREE.Mesh<ObservedGeometry, THREE.MeshBasicMaterial> {
    const geometry: ObservedGeometry = new ObservedGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(positions), 3),
    );
    const part: THREE.Mesh<ObservedGeometry, THREE.MeshBasicMaterial> =
      new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    part.position.x = x;
    part.updateMatrixWorld();
    return part;
  }
  const colored: ReturnType<typeof triangle> = triangle(0);
  const bare: ReturnType<typeof triangle> = triangle(2);
  const parts: readonly ReturnType<typeof triangle>[] = [colored, bare];
  const interleaved: Uint8Array = new Uint8Array([
    17, 255, 0, 0, 17, 0, 255, 0, 17, 0, 0, 255,
  ]);
  const rgbAttribute: THREE.InterleavedBufferAttribute =
    new THREE.InterleavedBufferAttribute(
      new THREE.InterleavedBuffer(interleaved, 4),
      3,
      1,
      true,
    );
  colored.geometry.setAttribute("color", rgbAttribute);
  colored.geometry.setAttribute(
    "reliefWeight",
    new THREE.BufferAttribute(new Float32Array([0.25, 0.5, 0.75]), 1),
  );

  const prepared: ReturnType<typeof flattenRigidParts> = flattenRigidParts(parts, "rigid pack");
  assert.ok(prepared.success);
  const { geometry, materials }: typeof prepared.value = prepared.value;
  assert.equal(retired.length, 2);
  for (const [index, clone] of retired.entries())
    assert.notEqual(clone, parts[index]!.geometry);

  assert.deepEqual(
    geometry.getAttribute("automoviePart").array,
    new Float32Array([0, 0, 0, 1, 1, 1]),
  );
  assert.equal(geometry.getAttribute("color").itemSize, 3);
  assert.equal(geometry.getAttribute("color").normalized, false);
  assert.deepEqual(
    geometry.getAttribute("color").array,
    new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]),
  );
  assert.deepEqual(
    geometry.getAttribute("reliefWeight").array,
    new Float32Array([0.25, 0.5, 0.75, 1, 1, 1]),
  );
  assert.deepEqual(
    geometry.getAttribute("position").array,
    new Float32Array([...positions, 2, 0, 0, 3, 0, 0, 2, 1, 0]),
  );
  assert.deepEqual(geometry.groups, [
    { start: 0, count: 3, materialIndex: 0 },
    { start: 3, count: 3, materialIndex: 1 },
  ]);
  for (const [index, part] of parts.entries()) {
    assert.equal(materials[index], part.material);
    assert.deepEqual(
      part.geometry.getAttribute("position").array,
      new Float32Array(positions),
    );
    assert.equal(part.geometry.hasAttribute("automoviePart"), false);
  }
  assert.equal(colored.geometry.getAttribute("color"), rgbAttribute);
  assert.deepEqual(
    interleaved,
    new Uint8Array([17, 255, 0, 0, 17, 0, 255, 0, 17, 0, 0, 255]),
  );
  assert.equal(bare.geometry.hasAttribute("color"), false);
  assert.equal(bare.geometry.hasAttribute("reliefWeight"), false);
  geometry.dispose();
  for (const part of parts) {
    part.geometry.dispose();
    part.material.dispose();
  }
});

test("wraps owned Float32 buffers directly without subclass copies and preserves RGBA, transforms and refusals", () => {
  // #4706 work-count guard: intermediate clones receive plain THREE.BufferAttribute
  // wrapping the newly created Float32Array directly rather than Float32BufferAttribute
  // (which copies the typed array in its constructor before mergeGeometries copies again).
  const attributed: Array<{
    name: string;
    isFloat32Subclass: boolean;
    isFloat32Array: boolean;
  }> = [];
  class ObservedCloneGeometry extends THREE.BufferGeometry {
    public override setAttribute(
      name: string,
      attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
    ): this {
      if (
        name === "automoviePart" ||
        name === "color" ||
        name === "reliefWeight"
      )
        attributed.push({
          name,
          isFloat32Subclass: attribute instanceof THREE.Float32BufferAttribute,
          isFloat32Array:
            attribute instanceof THREE.BufferAttribute &&
            attribute.array instanceof Float32Array,
        });
      return super.setAttribute(name, attribute);
    }

    public override clone(): this {
      const copy: ObservedCloneGeometry = new ObservedCloneGeometry();
      copy.copy(this);
      return copy as this;
    }
  }

  const rgbaGeo: ObservedCloneGeometry = new ObservedCloneGeometry();
  rgbaGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
  );
  rgbaGeo.setAttribute(
    "color",
    new THREE.BufferAttribute(
      new Float32Array([0.5, 0.25, 0.75, 0.4, 0, 1, 0, 0.8, 0, 0, 1, 0.6]),
      4,
    ),
  );
  const rgbaMesh: THREE.Mesh<ObservedCloneGeometry, THREE.MeshBasicMaterial> =
    new THREE.Mesh(rgbaGeo, new THREE.MeshBasicMaterial());
  rgbaMesh.rotation.set(0, Math.PI / 2, 0);
  rgbaMesh.position.set(1, 2, 3);
  rgbaMesh.updateMatrixWorld();

  const bareGeo: ObservedCloneGeometry = new ObservedCloneGeometry();
  bareGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 0, 0, 0, 1]), 3),
  );
  bareGeo.setAttribute(
    "reliefWeight",
    new THREE.BufferAttribute(new Float32Array([0.2, 0.4, 0.6]), 1),
  );
  const bareMesh: THREE.Mesh<ObservedCloneGeometry, THREE.MeshBasicMaterial> =
    new THREE.Mesh(bareGeo, new THREE.MeshBasicMaterial());
  bareMesh.updateMatrixWorld();

  // Clear observations from fixture setup so only flattenRigidParts writes count.
  attributed.length = 0;
  const prepared: ReturnType<typeof flattenRigidParts> = flattenRigidParts(
    [rgbaMesh, bareMesh],
    "rgba pack",
  );
  assert.ok(prepared.success);
  const packed: typeof prepared.value = prepared.value;
  assert.ok(attributed.length > 0);
  for (const record of attributed) {
    assert.equal(
      record.isFloat32Subclass,
      false,
      `${record.name} must wrap Float32Array directly without Float32BufferAttribute copy`,
    );
    assert.equal(record.isFloat32Array, true, `${record.name} keeps Float32Array storage`);
  }
  assert.equal(packed.geometry.getAttribute("color").itemSize, 4);
  assert.deepEqual(
    packed.geometry.getAttribute("color").array,
    new Float32Array([
      0.5, 0.25, 0.75, 0.4, 0, 1, 0, 0.8, 0, 0, 1, 0.6,
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
    ]),
  );
  assert.deepEqual(
    packed.geometry.getAttribute("reliefWeight").array,
    new Float32Array([1, 1, 1, 0.2, 0.4, 0.6]),
  );
  // 90 deg Y rotation maps (1, 0, 0) -> (0, 0, -1), then + (1, 2, 3) -> (1, 2, 2).
  const pos: THREE.BufferAttribute = packed.geometry.getAttribute(
    "position",
  ) as THREE.BufferAttribute;
  assert.ok(Math.abs(pos.getX(1) - 1) < 1e-6);
  assert.ok(Math.abs(pos.getY(1) - 2) < 1e-6);
  assert.ok(Math.abs(pos.getZ(1) - 2) < 1e-6);

  // Refusals: skinned, morph, multi-material, empty.
  const skinned: THREE.SkinnedMesh = new THREE.SkinnedMesh(
    bareGeo,
    new THREE.MeshBasicMaterial(),
  );
  const morphGeo: THREE.BufferGeometry = new THREE.BufferGeometry();
  morphGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
  );
  morphGeo.morphAttributes.position = [
    new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
  ];
  const morphMesh: THREE.Mesh = new THREE.Mesh(
    morphGeo,
    new THREE.MeshBasicMaterial(),
  );
  const multiMesh: THREE.Mesh = new THREE.Mesh(bareGeo, [
    new THREE.MeshBasicMaterial(),
    new THREE.MeshBasicMaterial(),
  ]);
  const refused: ReturnType<typeof flattenRigidParts> =
    flattenRigidParts([skinned, morphMesh, multiMesh], "refuse");
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.deepEqual(refused.errors.map((error) => error.path), [
    "$input.parts[0].skin", "$input.parts[1].geometry.morphAttributes", "$input.parts[2].material",
  ]);
  assert.match(refused.errors[0]!.reason, /skinned source mesh/u);
  assert.match(refused.errors[1]!.reason, /morph-target source geometry/u);
  assert.match(refused.errors[2]!.reason, /multi-material source mesh/u);
  const empty: ReturnType<typeof flattenRigidParts> = flattenRigidParts([], "refuse");
  assert.equal(empty.success, false);
  assert.equal(empty.value, null);
  assert.match(empty.errors[0]!.reason, /cannot be flattened/u);

  packed.geometry.dispose();
  rgbaGeo.dispose();
  bareGeo.dispose();
  morphGeo.dispose();
  rgbaMesh.material.dispose();
  bareMesh.material.dispose();
  (skinned.material as THREE.Material).dispose();
  (morphMesh.material as THREE.Material).dispose();
  for (const m of multiMesh.material as THREE.Material[]) m.dispose();
});
