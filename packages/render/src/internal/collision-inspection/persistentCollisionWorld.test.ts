import { AutoMovieEnginePhysicalGeometry } from "@automovie/engine";
import assert from "node:assert/strict";
import * as THREE from "three";
import { describe, test } from "vitest";

import type { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import { AutoMovieRenderMaterial } from "../../scene/AutoMovieRenderMaterial";
import { stockOpaqueDepthMaterial } from "../camera-inspection/stockOpaqueDepthMaterial";
import { observePlacedSceneCollisions } from "../inspection-identity/observePlacedSceneCollisions";
import { SETTLED_COLLISION_LIMITS } from "../production-admission/SETTLED_COLLISION_LIMITS";
import { bindCollisionAssembly } from "./bindCollisionAssembly";
import { bindCollisionIntangible } from "./bindCollisionIntangible";
import { createPersistentCollisionWorld } from "./createPersistentCollisionWorld";
import { createVersionedGeometryReadings } from "./createVersionedGeometryReadings";
import { observePersistentLayerCollisions } from "./observePersistentLayerCollisions";
import { syncPersistentCollisionWorld } from "./syncPersistentCollisionWorld";

describe("PersistentCollisionWorld (FIXED_SET / DYNAMIC_SET)", (): void => {
  test("promotes static bodies to FIXED_SET, skips static-vs-static work, detects late moves and matches cold collision output", async (): Promise<void> => {
    const geometry = await AutoMovieEnginePhysicalGeometry.prepare();
    const scene: THREE.Scene = new THREE.Scene();
    const material: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const floorGeo: THREE.BoxGeometry = new THREE.BoxGeometry(10, 0.2, 10);
    const propGeo: THREE.CylinderGeometry = new THREE.CylinderGeometry(
      0.2,
      0.2,
      0.6,
      12,
    );
    const moverGeo: THREE.IcosahedronGeometry = new THREE.IcosahedronGeometry(
      0.25,
      1,
    );
    const floor: THREE.Mesh = new THREE.Mesh(floorGeo, material);
    floor.name = "floor";
    floor.position.set(0, -0.1, 0);
    const staticProp: THREE.Mesh = new THREE.Mesh(propGeo, material);
    staticProp.name = "prop";
    staticProp.position.set(2, 0.35, 0);
    const mover: THREE.Mesh = new THREE.Mesh(moverGeo, material);
    mover.name = "mover";
    mover.position.set(-2, 0.5, 0);
    scene.add(floor, staticProp, mover);
    scene.updateMatrixWorld(true);

    try {
      const readings = createVersionedGeometryReadings();
      const world = createPersistentCollisionWorld(scene, "main", readings);
      assert.equal(world.proxies.length, 3);
      assert.equal(world.dynamicTree.leaves, 3);
      assert.equal(world.fixedTree.leaves, 0);

      for (let frame: number = 0; frame < 4; ++frame) {
        const seconds: number = frame / 30;
        mover.position.set(-2 + frame * 0.2, 0.5, 0);
        scene.updateMatrixWorld(true);
        if (frame > 0) assert.equal(syncPersistentCollisionWorld(world), true);
        const layer = {
          id: "main",
          root: scene,
          localSeconds: seconds,
          sweeps: [] as const,
        };
        const props = {
          time: { filmTime: seconds, outputFrame: frame },
          layers: [layer],
          geometry,
          refinement: "region" as const,
          limits: SETTLED_COLLISION_LIMITS,
        };
        const persistent = observePersistentLayerCollisions(world, props, layer);
        const cold = observePlacedSceneCollisions(props);
        assert.deepEqual(persistent.result, cold);
      }

      // After 2 stationary frames, floor and staticProp reside in FIXED_SET.
      assert.equal(world.fixedTree.leaves, 2);
      assert.equal(world.dynamicTree.leaves, 1);

      // Moving staticProp into floor migrates it from FIXED_SET -> DYNAMIC_SET
      // and reports the exact penetration immediately.
      staticProp.position.set(2, -0.05, 0);
      scene.updateMatrixWorld(true);
      assert.equal(syncPersistentCollisionWorld(world), true);
      assert.equal(world.fixedTree.leaves, 1);
      assert.equal(world.dynamicTree.leaves, 2);

      const layer = {
        id: "main",
        root: scene,
        localSeconds: 4 / 30,
        sweeps: [] as const,
      };
      const props = {
        time: { filmTime: 4 / 30, outputFrame: 4 },
        layers: [layer],
        geometry,
        refinement: "region" as const,
        limits: SETTLED_COLLISION_LIMITS,
      };
      const afterMove = observePersistentLayerCollisions(world, props, layer);
      const coldAfterMove = observePlacedSceneCollisions(props);
      assert.deepEqual(afterMove.result, coldAfterMove);
      assert.ok(
        afterMove.result.findings.some(
          (f) => f.paths.includes("floor") && f.paths.includes("prop"),
        ),
      );
    } finally {
      floorGeo.dispose();
      propGeo.dispose();
      moverGeo.dispose();
      material.dispose();
    }
  });

  test("keeps a rigidly moving assembly incremental without rebuild, and invalidates when hinged internally", async (): Promise<void> => {
    const geometry = await AutoMovieEnginePhysicalGeometry.prepare();
    const scene: THREE.Scene = new THREE.Scene();
    const material: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const boxGeo: THREE.BoxGeometry = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    const assembly: THREE.Group = new THREE.Group();
    assembly.name = "ball-assembly";
    const partA: THREE.Mesh = new THREE.Mesh(boxGeo, material);
    partA.name = "shell";
    const partB: THREE.Mesh = new THREE.Mesh(boxGeo, material);
    partB.name = "seam";
    partB.position.set(0.1, 0, 0);
    assembly.add(partA, partB);
    scene.add(assembly);
    scene.updateMatrixWorld(true);
    bindCollisionAssembly(assembly, [partA, partB]);

    try {
      const readings = createVersionedGeometryReadings();
      const world = createPersistentCollisionWorld(scene, "main", readings);
      // Translate and rotate the whole rigid assembly: must stay incremental.
      assembly.position.set(1.5, 0.8, -0.4);
      assembly.rotation.set(0.4, 1.1, -0.3);
      scene.updateMatrixWorld(true);
      assert.equal(syncPersistentCollisionWorld(world), true);
      const layer = {
        id: "main",
        root: scene,
        localSeconds: 1 / 30,
        sweeps: [] as const,
      };
      const props = {
        time: { filmTime: 1 / 30, outputFrame: 1 },
        layers: [layer],
        geometry,
        refinement: "region" as const,
        limits: SETTLED_COLLISION_LIMITS,
      };
      assert.deepEqual(
        observePersistentLayerCollisions(world, props, layer).result,
        observePlacedSceneCollisions(props),
      );

      // Hinge one member relative to the assembly root: must request rebuild.
      partB.position.set(0.25, 0.1, 0);
      scene.updateMatrixWorld(true);
      assert.equal(syncPersistentCollisionWorld(world), false);
    } finally {
      boxGeo.dispose();
      material.dispose();
    }
  });

  test("re-reads a material edited in place as the cold path does", async (): Promise<void> => {
    const geometry = await AutoMovieEnginePhysicalGeometry.prepare();
    const scene: THREE.Scene = new THREE.Scene();
    const floorMaterial: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const propMaterial: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const floorGeo: THREE.BoxGeometry = new THREE.BoxGeometry(10, 0.2, 10);
    const propGeo: THREE.BoxGeometry = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    const floor: THREE.Mesh = new THREE.Mesh(floorGeo, floorMaterial);
    floor.name = "floor";
    floor.position.set(0, -0.1, 0);
    // Sunk 0.05 m into the floor, so the stock pair reports a penetration.
    const prop: THREE.Mesh = new THREE.Mesh(propGeo, propMaterial);
    prop.name = "prop";
    prop.position.set(0, 0.15, 0);
    scene.add(floor, prop);
    scene.updateMatrixWorld(true);

    try {
      const world = createPersistentCollisionWorld(scene, "main", createVersionedGeometryReadings());
      const layer = { id: "main", root: scene, localSeconds: 0, sweeps: [] as const };
      const props = {
        time: { filmTime: 0, outputFrame: 0 },
        layers: [layer],
        geometry,
        refinement: "region" as const,
        limits: SETTLED_COLLISION_LIMITS,
      };
      const stock = observePersistentLayerCollisions(world, props, layer).result;
      assert.deepEqual(stock, observePlacedSceneCollisions(props));
      assert.ok(stock.findings.some((f) => f.paths.includes("prop")));

      const edits: readonly (readonly [Partial<THREE.MeshBasicMaterial>, Partial<THREE.MeshBasicMaterial>])[] = [
        [{ transparent: true }, { transparent: false }],
        [{ visible: false }, { visible: true }],
        [{ alphaTest: 0.5 }, { alphaTest: 0 }],
        [{ side: THREE.BackSide }, { side: THREE.FrontSide }],
      ];
      for (const [edit, restore] of edits) {
        Object.assign(propMaterial, edit);
        assert.equal(syncPersistentCollisionWorld(world), true);
        const observed = observePersistentLayerCollisions(world, props, layer).result;
        assert.deepEqual(observed, observePlacedSceneCollisions(props), JSON.stringify(edit));
        assert.equal(observed.findings.some((f) => f.paths.includes("prop")), false);

        Object.assign(propMaterial, restore);
        assert.equal(syncPersistentCollisionWorld(world), true);
        assert.deepEqual(observePersistentLayerCollisions(world, props, layer).result, stock);
      }
    } finally {
      floorGeo.dispose();
      propGeo.dispose();
      floorMaterial.dispose();
      propMaterial.dispose();
    }
  });

  test("reads no part of a subtree that is no solid and keeps the world through its changes", async (): Promise<void> => {
    const geometry = await AutoMovieEnginePhysicalGeometry.prepare();
    const scene: THREE.Scene = new THREE.Scene();
    const material: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const floorGeo: THREE.BoxGeometry = new THREE.BoxGeometry(10, 0.2, 10);
    const poolGeo: THREE.BoxGeometry = new THREE.BoxGeometry(2, 0.5, 2);
    const cardGeo: THREE.PlaneGeometry = new THREE.PlaneGeometry(1, 1);
    const floor: THREE.Mesh = new THREE.Mesh(floorGeo, material);
    floor.name = "floor";
    // Water sunk into the floor and fog cards drawn as an instanced batch.
    const effects: THREE.Group = new THREE.Group();
    effects.name = "effects";
    const pool: THREE.Mesh = new THREE.Mesh(poolGeo, material);
    pool.name = "pool";
    const cards: THREE.InstancedMesh = new THREE.InstancedMesh(cardGeo, material, 2);
    cards.name = "cards";
    effects.add(pool, cards);
    bindCollisionIntangible(effects);
    scene.add(floor, effects);
    scene.updateMatrixWorld(true);

    try {
      const world = createPersistentCollisionWorld(scene, "main", createVersionedGeometryReadings());
      assert.equal(world.unsupportedForPersistent, false);
      assert.deepEqual(world.proxies.map((proxy) => proxy.id), ["floor"]);
      const layer = { id: "main", root: scene, localSeconds: 0, sweeps: [] as const };
      const props = {
        time: { filmTime: 0, outputFrame: 0 },
        layers: [layer],
        geometry,
        refinement: "region" as const,
        limits: SETTLED_COLLISION_LIMITS,
      };
      // The floor alone is checked: no part row names the pool or the cards.
      const cold = observePlacedSceneCollisions(props);
      assert.deepEqual(cold, {
        findings: [],
        coverage: [
          {
            check: "collision",
            key: JSON.stringify(["main", "layer"]),
            required: false,
            success: true,
          },
        ],
      });
      assert.deepEqual(observePersistentLayerCollisions(world, props, layer).result, cold);

      // Effects showing and hiding inside the subtree need no rebuild.
      cards.visible = false;
      pool.position.y = 0.4;
      scene.updateMatrixWorld(true);
      assert.equal(syncPersistentCollisionWorld(world), true);
    } finally {
      floorGeo.dispose();
      poolGeo.dispose();
      cardGeo.dispose();
      cards.dispose();
      material.dispose();
    }
  });

  /**
   * Verify the authored shell through both collision readers and the depth mask.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Mounts a closed translucent cylinder and an intersecting box, then checks both inspection paths before and after the material is withdrawn.
   * @evidence contracts/development/testing.md#independent-expectations The box's lower vertices lie inside the cylinder and the upper ones above it. The blend and zero-opacity endpoints have known depth and visibility outcomes.
   */
  test("reads an authored translucent shell as a solid without making it an opaque blocker", async (): Promise<void> => {
    const geometry: Awaited<ReturnType<typeof AutoMovieEnginePhysicalGeometry.prepare>> =
      await AutoMovieEnginePhysicalGeometry.prepare();
    const scene: THREE.Scene = new THREE.Scene();
    const glass: THREE.MeshPhysicalMaterial = AutoMovieRenderMaterial.build({
      id: "shell",
      name: null,
      baseColor: { r: 0.4, g: 0.7, b: 0.9, a: null, hex: null },
      metallic: 0,
      roughness: 0.1,
      emissive: null,
      opacity: 0.32,
      baseColorTexture: null,
    });
    const cloned: THREE.MeshPhysicalMaterial = glass.clone();
    const display: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const shell: THREE.CylinderGeometry = new THREE.CylinderGeometry(
      0.4,
      0.4,
      0.06,
      8,
    );
    const box: THREE.BoxGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const wing: THREE.Mesh = new THREE.Mesh(shell, cloned);
    const prop: THREE.Mesh = new THREE.Mesh(box, display);
    wing.name = "wing";
    prop.name = "prop";
    prop.position.y = 0.04;
    scene.add(wing, prop);
    scene.updateMatrixWorld(true);
    const layer: AutoMovieRenderInspection.IPlacedSceneCollisionLayer = {
      id: "main",
      root: scene,
      localSeconds: 0,
      required: true,
      sweeps: [],
    };
    const props: AutoMovieRenderInspection.IPlacedSceneCollisionProps = {
      time: { filmTime: 0 },
      layers: [layer],
      geometry,
      refinement: "region",
      limits: SETTLED_COLLISION_LIMITS,
    };
    try {
      assert.equal(stockOpaqueDepthMaterial(cloned), false);
      const world: ReturnType<typeof createPersistentCollisionWorld> =
        createPersistentCollisionWorld(scene, "main", createVersionedGeometryReadings());
      const report: AutoMovieRenderInspection.IPlacedSceneCollisionResult =
        observePersistentLayerCollisions(world, props, layer).result;
      assert.deepEqual(report, observePlacedSceneCollisions(props));
      assert.ok(report.findings.some(({ code, paths }) =>
        code === "scene-penetration" && paths.includes("wing") && paths.includes("prop"),
      ));
      assert.ok(!report.coverage.some((row) => !row.success && row.paths?.includes("wing")));
      cloned.opacity = 0;
      assert.equal(syncPersistentCollisionWorld(world), true);
      const withdrawn: AutoMovieRenderInspection.IPlacedSceneCollisionResult =
        observePersistentLayerCollisions(world, props, layer).result;
      assert.deepEqual(withdrawn, observePlacedSceneCollisions(props));
      assert.equal(withdrawn.findings.length, 0);
    } finally {
      shell.dispose();
      box.dispose();
      glass.dispose();
      cloned.dispose();
      display.dispose();
    }
  });
});
