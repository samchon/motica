import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMovieNearSurfaceError,
  IAutoMovieResult,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieRenderFilm,
  AutoMovieRenderInspectionCamera,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderFilmProduction,
} from "../../index";
import * as THREE from "three";

import { InspectionScene } from "../test/render/InspectionScene";

/**
 * The near-surface measure reports how much of a delivered frame surfaces
 * nearer than a distance cover, leaving subjects out, and the placed camera
 * check refuses a frame a near wall owns.
 *
 * Scenarios:
 *
 * 1. A wall 0.5 m in front of a 60 degree camera fills the frame: at 1 m the
 *    measure finds the whole frame near, all of it the wall. Turned to show the
 *    camera its culled back, the one-sided wall draws nothing and is not near.
 * 2. The same wall 3 m away is not near, and no triangle is read.
 * 3. A 0.2 m subject box 0.3 m in front of the lens, before a wall at 0.8 m, takes
 *    the 14 x 14 rays its front face covers, so 380 of 576 rays stay near, all
 *    of them the wall.
 * 4. With that box required, the placed check warns by default that the wall
 *    dominates the frame; an authored limit makes the row required and the
 *    breach an error; the wall at 3 m passes.
 * 5. An instanced crowd at 0.6 m and a plane at 1.3 m whose displacement map
 *    reaches 0.5 m toward the lens are listed as skipped and leave the check
 *    unsupported; an instanced crowd at 5 m is not listed.
 * 6. The draw subject hands a production's `inspectionCamera` `nearSurface` to the
 *    observation as a required limit, and without one the frame only warns.
 *
 * Guards: a snapshot that drops instanced or displaced meshes silently, or
 * admits a displaced mesh by its undisplaced box, misses scenario 5; an adapter
 * that drops `nearSurface` reports scenario 6 as a warning.
 */
test("measures near surfaces apart from subjects and refuses a frame a near wall owns", async (): Promise<void> => {
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
    60,
    1,
    0.1,
    100,
  );
  const material: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial();
  const set: THREE.Group = new THREE.Group();
  set.name = "set";
  const wall: THREE.Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    material,
  );
  wall.name = "wall";
  set.add(wall);
  const subject: THREE.Mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.2),
    material,
  );
  subject.name = "hero";
  const stage: THREE.Scene = InspectionScene.scene(set);
  function measure(
    subjects: readonly THREE.Object3D[],
  ): AutoMovieRenderInspectionCamera.INearSurface {
    stage.updateMatrixWorld(true);
    const result: IAutoMovieResult<AutoMovieRenderInspectionCamera.INearSurface, IAutoMovieNearSurfaceError, null> =
      AutoMovieRenderInspectionCamera.measureNearSurface({
        scene: stage,
        camera,
        subjects,
        distance: 1,
        triangleBudget: Number.MAX_SAFE_INTEGER,
      });
    if (!result.success) throw new Error(result.errors[0]!.reason);
    assert.ok(result.value !== null);
    return result.value;
  }

  // 1. A wall at 0.5 m.
  wall.position.set(0, 0, -0.5);
  const close: AutoMovieRenderInspectionCamera.INearSurface = measure([]);
  assert.deepEqual([
      close.rays,
      close.fraction,
      close.nodes.map(
        (node: AutoMovieRenderInspectionCamera.INearSurfaceNode): string =>
          node.path,
      ),
    ],
    [576, 1, ["set/wall"]],
  );
  InspectionScene.close("its nearest depth", [close.nodes[0]!.depth], [0.5]);

  wall.rotation.y = Math.PI;
  assert.deepEqual(measure([]).fraction,
    0,
  );
  wall.rotation.y = 0;

  // 2. A wall at 3 m.
  wall.position.set(0, 0, -3);
  const distant: AutoMovieRenderInspectionCamera.INearSurface = measure([]);
  assert.deepEqual([distant.fraction, distant.nodes.length, distant.triangles],
    [0, 0, 0],
  );

  // 3. A subject in front of a wall.
  wall.position.set(0, 0, -0.8);
  subject.position.set(0, 0, -0.4);
  stage.add(subject);
  const blocked: AutoMovieRenderInspectionCamera.INearSurface = measure([
    subject,
  ]);
  assert.deepEqual([
      Math.round(blocked.fraction * blocked.rays),
      blocked.nodes.map(
        (node: AutoMovieRenderInspectionCamera.INearSurfaceNode): string =>
          node.path,
      ),
    ],
    [380, ["set/wall"]],
  );

  // 4. The placed check.
  function observe(
    nearSurface?: AutoMovieRenderInspectionCamera.INearSurfaceLimit,
  ): Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage"> {
    stage.updateMatrixWorld(true);
    return AutoMovieRenderInspectionCamera.observePlaced({
      sample: {
        time: { filmTime: 0 },
        scene: stage,
        camera,
        width: 100,
        height: 100,
        mode: "capture",
      },
      targets: [{ path: "hero", target: subject }],
      ...(nearSurface === undefined ? {} : { nearSurface }),
    });
  }
  function report(
    packet: Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage">,
  ): (string | boolean)[] {
    const row: IAutoMovieInspectionDiagnostics.ICoverage | undefined =
      packet.coverage.find(
        (entry: IAutoMovieInspectionDiagnostics.ICoverage): boolean =>
          entry.check === "camera-near-surface",
      );
    return [
      row?.required ?? "absent",
      row?.success ?? "absent",
      ...packet.findings
        .filter(
          (finding: IAutoMovieInspectionDiagnostics.IFinding): boolean =>
            finding.check === "camera-near-surface",
        )
        .flatMap(
          (finding: IAutoMovieInspectionDiagnostics.IFinding): string[] => [
            finding.code,
            finding.category,
            ...finding.paths,
          ],
        ),
    ];
  }
  assert.deepEqual(report(observe()), [
    false,
    true,
    "camera-near-surface-dominates",
    "warning",
    "set/wall",
  ]);
  assert.deepEqual(report(observe({ distance: 1, maxCoverage: 0.5 })),
    [true, true, "camera-near-surface-dominates", "error", "set/wall"],
  );
  wall.position.set(0, 0, -3);
  assert.deepEqual(report(observe()), [
    false,
    true,
  ]);

  // 5. Meshes the CPU cannot read: an instanced crowd at 0.6 m, a relief plane
  // at 1.3 m whose displacement reaches 0.5 m toward the lens, and an instanced
  // crowd at 5 m.
  const crowd: THREE.InstancedMesh = instanced("crowd", [0.3, -0.3], -0.6);
  const far: THREE.InstancedMesh = instanced("far", [0], -5);
  const relief: THREE.Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({
      displacementMap: new THREE.Texture(),
      displacementScale: 0.5,
    }),
  );
  relief.name = "relief";
  relief.position.set(0, 0, -1.3);
  set.add(crowd, relief, far);
  const unread: AutoMovieRenderInspectionCamera.INearSurface = measure([
    subject,
  ]);
  assert.deepEqual([unread.skipped, unread.fraction],
    [["set/crowd", "set/relief"], 0],
  );
  const unsupported: IAutoMovieInspectionDiagnostics.ICoverage | undefined =
    observe().coverage.find(
      (entry: IAutoMovieInspectionDiagnostics.ICoverage): boolean =>
        entry.check === "camera-near-surface",
    );
  assert.deepEqual(unsupported?.success === false ? unsupported.type : "settled",
    "unsupported",
  );
  set.remove(crowd, relief, far);

  // 6. A production's authored limit reaches the placed observation.
  wall.position.set(0, 0, -0.8);
  stage.updateMatrixWorld(true);
  async function production(
    nearSurface?: AutoMovieRenderInspectionCamera.INearSurfaceLimit,
  ): Promise<IAutoMovieInspectionDiagnostics> {
    const draw: IAutoMovieRenderDrawScene = await AutoMovieRenderFilm.subject(
      "near",
      {
        durationSeconds: 1,
        fps: 10,
        width: 100,
        height: 100,
        create: async (): Promise<IAutoMovieRenderFilmProduction> => ({
          scene: stage,
          camera,
          inspectionCamera:
            (): IAutoMovieRenderFilmProduction.IInspectionCamera => ({
              targets: [{ path: "hero", target: subject }],
              ...(nearSurface === undefined ? {} : { nearSurface }),
            }),
          seek: (): void => {},
          dispose: (): void => {},
        }),
      },
    ).create();
    try {
      return draw.inspectPlaced!({
        time: { filmTime: 0 },
        scene: stage,
        camera,
        width: 100,
        height: 100,
        mode: "capture",
      });
    } finally {
      draw.dispose();
    }
  }
  assert.deepEqual(report(await production({ distance: 1, maxCoverage: 0.5 })),
    [true, true, "camera-near-surface-dominates", "error", "set/wall"],
  );
  assert.deepEqual(report(await production()),
    [false, true, "camera-near-surface-dominates", "warning", "set/wall"],
  );

  for (const mesh of [wall, subject, crowd, far, relief])
    mesh.geometry.dispose();
  material.dispose();
  (relief.material as THREE.Material).dispose();

  /** An instanced mesh of 0.1 m boxes at the given x offsets and depth. */
  function instanced(
    name: string,
    offsets: readonly number[],
    z: number,
  ): THREE.InstancedMesh {
    const mesh: THREE.InstancedMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.1),
      material,
      offsets.length,
    );
    mesh.name = name;
    offsets.forEach((x: number, index: number): void => {
      mesh.setMatrixAt(index, new THREE.Matrix4().makeTranslation(x, 0, z));
    });
    return mesh;
  }
});
