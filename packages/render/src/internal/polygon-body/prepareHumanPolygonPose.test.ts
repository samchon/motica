import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieHumanBonePlacement } from "@automovie/interface";
import * as THREE from "three";

import { indexHumanPolygonPose } from "./indexHumanPolygonPose";
import { prepareHumanPolygonPose } from "./prepareHumanPolygonPose";

const chest: IAutoMovieHumanBonePlacement = { bone: "chest", position: { x: 1, y: 2, z: 3 }, rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 } };
const head: IAutoMovieHumanBonePlacement = { bone: "head", position: { x: 0, y: 4, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

interface IBound {
  apply: ReturnType<typeof prepareHumanPolygonPose>;
  drawing: THREE.Group;
  chestTarget: THREE.Group;
  headTarget: THREE.Group;
}

/** A drawing whose chest target hangs directly under it and whose head target sits in a surface group, as the polygon builds it. */
function bind(opening: IAutoMovieHumanBonePlacement[] = [chest, head]): IBound {
  const drawing: THREE.Group = new THREE.Group();
  const surface: THREE.Group = new THREE.Group();
  const chestTarget: THREE.Group = new THREE.Group();
  const headTarget: THREE.Group = new THREE.Group();
  drawing.add(chestTarget, surface);
  surface.add(headTarget);
  const required: string[] = ["chest", "head"];
  const apply: ReturnType<typeof prepareHumanPolygonPose> = prepareHumanPolygonPose(
    drawing,
    new Map([
      ["chest", [chestTarget]],
      ["head", [headTarget]],
    ]),
    required,
    indexHumanPolygonPose(opening, required),
    2,
  );
  return { apply, drawing, chestTarget, headTarget };
}

function expectVector(actual: THREE.Vector3, x: number, y: number, z: number): void {
  assert.ok(actual.distanceTo(new THREE.Vector3(x, y, z)) < 1e-12, `${actual.toArray()} != ${[x, y, z]}`);
}

describe("prepareHumanPolygonPose", (): void => {
  test("moves the chest centre back along its placed depth axis and keeps the back fixed", (): void => {
    const { apply, chestTarget } = bind();
    apply({ posed: [chest, head], compression: 1 });
    // The placed +X depth axis is world +Y under a quarter turn about Z.
    expectVector(chestTarget.position, 1, 1.5, 3);
    expectVector(chestTarget.scale, 0.5, 1, 1);
    expectVector(chestTarget.localToWorld(new THREE.Vector3(-1, 0, 0)), 1, 1, 3);
    expectVector(chestTarget.localToWorld(new THREE.Vector3(1, 0, 0)), 1, 2, 3);
  });

  test("clamps compression to the chest depth and restores the uncompressed target", (): void => {
    const { apply, chestTarget } = bind();
    apply({ posed: [chest, head], compression: 5 });
    expectVector(chestTarget.position, 1, 1, 3);
    expectVector(chestTarget.scale, 0, 1, 1);
    apply({ posed: [chest, head], compression: -1 });
    expectVector(chestTarget.position, 1, 2, 3);
    expectVector(chestTarget.scale, 1, 1, 1);
    apply({ posed: [chest, head], compression: 1 });
    apply({ posed: [chest, head] });
    expectVector(chestTarget.position, 1, 2, 3);
    expectVector(chestTarget.scale, 1, 1, 1);
    assert.deepEqual(chest.position, [1, 2, 3]);
  });

  test("leaves a surface-grouped target's composition to the drawing's one world pass", (): void => {
    // The pre-#4762 pose composed every target's local matrix on every sample, so
    // its world flag was raised before the world pass; the bound slots defer it.
    const { apply, drawing, headTarget } = bind();
    const moved: IAutoMovieHumanBonePlacement = { ...head, position: { x: 0, y: 5, z: 0 } };
    apply({ posed: [chest, moved] });
    assert.equal(headTarget.matrixWorldNeedsUpdate, false);
    assert.deepEqual(headTarget.matrix.elements, new THREE.Matrix4().elements);
    drawing.updateWorldMatrix(true, true);
    assert.deepEqual(
      headTarget.matrixWorld.elements,
      new THREE.Matrix4().compose(new THREE.Vector3(0, 5, 0), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)).elements,
    );
  });

  test("places shuffled and extra-joint samples by name exactly as ordered ones", (): void => {
    const ordered: IBound = bind();
    const shuffled: IBound = bind();
    const moved: IAutoMovieHumanBonePlacement = { ...head, position: { x: 0, y: 6, z: 1 } };
    ordered.apply({ posed: [chest, moved] });
    shuffled.apply({ posed: [{ bone: "extra", position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, moved, chest] });
    assert.deepEqual(shuffled.headTarget.position.toArray(), ordered.headTarget.position.toArray());
    assert.deepEqual(shuffled.chestTarget.quaternion.toArray(), ordered.chestTarget.quaternion.toArray());
  });

  test("refuses an ordered sample with a non-unit rotation before changing the drawing", (): void => {
    const { apply, headTarget } = bind();
    assert.throws((): void => apply({ posed: [chest, { ...head, rotation: { x: 0, y: 0, z: 0, w: 2 } }] }), /Invalid or duplicate polygon placement: head/u);
    assert.throws((): void => apply({ posed: [chest] }), /Missing polygon placement: head/u);
    assert.deepEqual(headTarget.position.toArray(), [0, 0, 0]);
  });

  test("reads bindings and opening only at preparation on ordered samples and matches the shuffled fallback bit-exactly", (): void => {
    let bindingGets: number = 0;
    let bindingIterates: number = 0;
    let openingKeys: number = 0;

    class CountingBindings extends Map<string, readonly THREE.Object3D[]> {
      public override get(key: string): readonly THREE.Object3D[] | undefined {
        ++bindingGets;
        return super.get(key);
      }

      public override [Symbol.iterator]() {
        ++bindingIterates;
        return super[Symbol.iterator]();
      }
    }

    class CountingOpening extends Map<string, IAutoMovieHumanBonePlacement> {
      public override keys() {
        ++openingKeys;
        return super.keys();
      }
    }

    const drawing: THREE.Group = new THREE.Group();
    const surface: THREE.Group = new THREE.Group();
    const chestTarget: THREE.Group = new THREE.Group();
    const headTarget: THREE.Group = new THREE.Group();
    drawing.add(chestTarget, surface);
    surface.add(headTarget);
    const required: string[] = ["chest", "head"];
    const bindings: CountingBindings = new CountingBindings([
      ["chest", [chestTarget]],
      ["head", [headTarget]],
    ]);
    const opening: CountingOpening = new CountingOpening(
      indexHumanPolygonPose([chest, head], required),
    );
    const apply = prepareHumanPolygonPose(drawing, bindings, required, opening, 2);
    const preparedGets: number = bindingGets;
    const preparedIterates: number = bindingIterates;
    const preparedKeys: number = openingKeys;
    assert.equal(preparedGets, 2);
    assert.equal(preparedIterates, 0);
    assert.equal(preparedKeys, 1);

    const reference: IBound = bind();
    const samples: readonly { posed: IAutoMovieHumanBonePlacement[]; compression: number }[] = [
      { posed: [{ bone: "chest", position: { x: -0, y: 2, z: 3 }, rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 } }, head], compression: 0.75 },
      { posed: [chest, { bone: "head", position: { x: 0.5, y: 4.25, z: -0.5 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }], compression: 0 },
      { posed: [chest, { bone: "head", position: { x: -0, y: -0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }], compression: 1.5 },
    ];
    for (const sample of [...samples, ...samples, ...[...samples].reverse()]) {
      apply(sample);
      // Compare against shuffled fallback on an independent drawing.
      reference.apply({ posed: [sample.posed[1]!, sample.posed[0]!], compression: sample.compression });
      for (const [a, b] of [
        [chestTarget, reference.chestTarget],
        [headTarget, reference.headTarget],
      ] as const) {
        assert.ok(Object.is(a.position.x, b.position.x));
        assert.ok(Object.is(a.position.y, b.position.y));
        assert.ok(Object.is(a.position.z, b.position.z));
        assert.ok(Object.is(a.quaternion.x, b.quaternion.x));
        assert.ok(Object.is(a.quaternion.y, b.quaternion.y));
        assert.ok(Object.is(a.quaternion.z, b.quaternion.z));
        assert.ok(Object.is(a.quaternion.w, b.quaternion.w));
        assert.ok(Object.is(a.scale.x, b.scale.x));
        assert.ok(Object.is(a.scale.y, b.scale.y));
        assert.ok(Object.is(a.scale.z, b.scale.z));
      }
    }
    // Work-count guard: ordered playback never re-reads bindings or opening.
    assert.equal(bindingGets, preparedGets);
    assert.equal(bindingIterates, preparedIterates);
    assert.equal(openingKeys, preparedKeys);

    // Controlled reproduction: a shuffled sample falls back to iterating bindings.
    apply({ posed: [head, chest] });
    assert.equal(bindingIterates, preparedIterates + 1);
  });

  test("skips redundant Euler recomputation on unchanged quaternions while updating when rotation changes", (): void => {
    const { apply, headTarget } = bind();
    let eulerSyncs: number = 0;
    const originalSetFromQuaternion: typeof headTarget.rotation.setFromQuaternion =
      headTarget.rotation.setFromQuaternion.bind(headTarget.rotation);
    headTarget.rotation.setFromQuaternion = (
      q: THREE.Quaternion,
      order?: THREE.EulerOrder,
      update?: boolean,
    ): THREE.Euler => {
      ++eulerSyncs;
      return originalSetFromQuaternion(q, order, update);
    };

    // Initial head rotation is already identity (0, 0, 0, 1): zero Euler syncs.
    apply({ posed: [chest, head] });
    assert.equal(eulerSyncs, 0);

    // Changing rotation triggers one Euler sync.
    const turned: IAutoMovieHumanBonePlacement = {
      ...head,
      rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
    };
    apply({ posed: [chest, turned] });
    assert.equal(eulerSyncs, 1);

    // Repeating the same rotation with a moved position triggers zero additional Euler syncs.
    apply({ posed: [chest, { ...turned, position: { x: 1, y: 4, z: 2 } }] });
    assert.equal(eulerSyncs, 1);
    assert.deepEqual(headTarget.position.toArray(), [1, 4, 2]);
  });
});
