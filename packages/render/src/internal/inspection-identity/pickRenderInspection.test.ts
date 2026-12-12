import type {
  IAutoMovieInspectionPick,
  IAutoMovieInspectionPickHit,
  IAutoMovieInspectionRequest,
  IAutoMovieNearSurfaceError,
  IAutoMovieResult,
} from "@automovie/interface";
import assert from "node:assert/strict";
import * as THREE from "three";
import { describe, test } from "vitest";

import {
  AutoMovieRenderInspection,
  AutoMovieRenderInspectionCamera,
  AutoMovieRenderInspectionRequest,
} from "../../index";
import { InspectionScene } from "../test/render/InspectionScene";

describe("posed surfaces", (): void => {
  /**
   * A pick reports every drawn surface under one point of a frame, nearest first,
   * on the posed geometry the frame draws.
   *
   * Scenarios:
   *
   * 1. Through the centre of the frame, a transparent pane 2 m away in front of an
   *    opaque 1 m box 5 m away gives both hits in depth order, 2 and 4.5 m: the
   *    pane, not opaque, then the box's front face, each with its path, scene
   *    node and material. The box's far face, culled by its one-sided material,
   *    is not drawn and not reported; made two-sided, it is, at 5.5 m. The centre
   *    lies on the diagonal two triangles share, and each face is reported once.
   * 2. An instanced mesh on the ray is listed as skipped, and one off the ray is
   *    not.
   * 3. A skinned strip whose upper bone is moved 0.5 m to the side is hit where only
   *    the posed strip lies, near its upper end, and the hit names the upper bone
   *    with a blended weight of 0.95.
   * 4. `pick` reads `u:v` points, writes them back in order, and refuses a fraction
   *    outside [0, 1] and a point without both fractions.
   */
  test("reports every drawn surface under a frame point nearest first on the posed geometry", (): void => {
    const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
      60,
      1,
      0.1,
      100,
    );

    // 1. A pane in front of a box.
    const glass: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({
      name: "glass",
      transparent: true,
      opacity: 0.4,
    });
    const wood: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      name: "wood",
    });
    const opening: THREE.Group = new THREE.Group();
    opening.name = "window";
    const pane: THREE.Mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glass);
    pane.name = "pane";
    pane.position.set(0, 0, -2);
    opening.add(pane);
    const crate: THREE.Group = new THREE.Group();
    crate.name = "crate";
    const body: THREE.Mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wood);
    body.name = "body";
    body.position.set(0, 0, -5);
    crate.add(body);
    const near: THREE.InstancedMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.2),
      wood,
      1,
    );
    near.name = "rocks";
    near.position.set(0, 0, -8);
    const far: THREE.InstancedMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.2),
      wood,
      1,
    );
    far.name = "pebbles";
    far.position.set(5, 0, -8);
    const stage: THREE.Scene = InspectionScene.scene(opening, crate, near, far);

    const centre: IAutoMovieInspectionPick = AutoMovieRenderInspection.pick({
      scene: stage,
      camera,
      point: { u: 0.5, v: 0.5 },
    });
    assert.deepEqual(centre.hits.map(
        (
          hit: IAutoMovieInspectionPickHit,
        ): [string, string, string | null, string, boolean] => [
          hit.path,
          hit.node,
          hit.material,
          hit.materialType,
          hit.opaque,
        ],
      ),
      [
        ["window/pane", "window", "glass", "MeshBasicMaterial", false],
        ["crate/body", "crate", "wood", "MeshStandardMaterial", true],
      ],
    );
    InspectionScene.close(
      "depths along the view axis",
      centre.hits.map((hit: IAutoMovieInspectionPickHit): number => hit.depth),
      [2, 4.5],
    );
    assert.deepEqual(centre.hits.map(
        (hit: IAutoMovieInspectionPickHit): IAutoMovieInspectionPickHit["bone"] =>
          hit.bone,
      ),
      [null, null],
    );
    wood.side = THREE.DoubleSide;
    InspectionScene.close(
      "a two-sided box shows its far face too",
      AutoMovieRenderInspection.pick({
        scene: stage,
        camera,
        point: { u: 0.5, v: 0.5 },
      }).hits.map((hit: IAutoMovieInspectionPickHit): number => hit.depth),
      [2, 4.5, 5.5],
    );
    wood.side = THREE.FrontSide;

    // 2. Instanced meshes.
    assert.deepEqual(centre.skipped,
      ["rocks"],
    );

    // 3. A posed skinned strip.
    const geometry: THREE.PlaneGeometry = new THREE.PlaneGeometry(0.2, 2, 1, 2);
    geometry.translate(0, 1, 0);
    // Rows run from the top: y = 2, then y = 1, then y = 0.
    geometry.setAttribute(
      "skinIndex",
      new THREE.Uint16BufferAttribute(
        [1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        4,
      ),
    );
    geometry.setAttribute(
      "skinWeight",
      new THREE.Float32BufferAttribute(
        [
          1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0, 0.5, 0.5, 0, 0, 1, 0, 0, 0, 1,
          0, 0, 0,
        ],
        4,
      ),
    );
    const strip: THREE.SkinnedMesh = new THREE.SkinnedMesh(
      geometry,
      new THREE.MeshBasicMaterial({ name: "skin", side: THREE.DoubleSide }),
    );
    strip.name = "skin";
    const root: THREE.Bone = new THREE.Bone();
    root.name = "root";
    const upper: THREE.Bone = new THREE.Bone();
    upper.name = "upper";
    upper.position.set(0, 1, 0);
    root.add(upper);
    strip.add(root);
    const hero: THREE.Group = new THREE.Group();
    hero.name = "hero";
    hero.position.set(0, -1, -3);
    hero.add(strip);
    const actor: THREE.Scene = InspectionScene.scene(hero);
    strip.bind(new THREE.Skeleton([root, upper]));
    upper.position.x += 0.5;
    actor.updateMatrixWorld(true);
    // At strip height 1.9 the posed strip is centred 0.475 m to the side.
    const target: THREE.Vector3 = new THREE.Vector3(0.5, 0.9, -3).project(camera);
    const posed: IAutoMovieInspectionPick = AutoMovieRenderInspection.pick({
      scene: actor,
      camera,
      point: { u: (target.x + 1) / 2, v: (1 - target.y) / 2 },
    });
    assert.deepEqual(posed.hits.map((hit: IAutoMovieInspectionPickHit): string => hit.path),
      ["hero/skin"],
    );
    assert.deepEqual(posed.hits[0]?.bone?.name,
      "upper",
    );
    InspectionScene.close(
      "its blended weight",
      [posed.hits[0]?.bone?.weight ?? 0],
      [0.95],
    );

    // 4. The request key.
    function read(text: string): IAutoMovieInspectionRequest {
      return AutoMovieRenderInspectionRequest.parseRequest(
        (key: string): string | undefined => (key === "pick" ? text : undefined),
      );
    }
    assert.deepEqual(read("0.5:0.25, 1:0").pick, [
      { u: 0.5, v: 0.25 },
      { u: 1, v: 0 },
    ]);
    assert.deepEqual(AutoMovieRenderInspectionRequest.formatRequest(read("0.5:0.25, 1:0")),
      [["pick", "0.5:0.25,1:0"]],
    );
    for (const bad of ["1.5:0", "0.5", "0.5:-0.1"])
      assert.throws((): void => {
        read(bad);
      }, Error, bad);
  });
});

describe("sparse draw ranges", (): void => {
  /**
   * A small indexed draw range of a large vertex attribute uses only its posed corners.
   *
   * Scenarios:
   *
   * 1. Two indexed quads within the range share vertices within each material.
   *    Only those eight source vertices are posed and picked at their two depths.
   * 2. A near-surface budget excludes the glass quad. A budget of one triangle
   *    refuses before posing, and a budget of two measures the whole opaque quad.
   *
   */
  test("reads only the posed corners a small draw range of a large attribute uses", (): void => {
    const count: number = 131_072;
    const glassStart: number = 65_536;
    const wallStart: number = 100_000;
    const geometry: THREE.BufferGeometry = new THREE.BufferGeometry();
    const positions: Float32Array = new Float32Array(count * 3);
    function quad(start: number, z: number): void {
      positions.set([-1, -1, z, 1, -1, z, -1, 1, z, 1, 1, z], start * 3);
    }
    function indexedQuad(start: number): number[] {
      return [start, start + 1, start + 2, start + 1, start + 3, start + 2];
    }
    quad(0, -0.125);
    quad(glassStart, -0.25);
    quad(wallStart, -0.5);
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const outside: number[] = [0, 1, 2];
    geometry.setIndex(
      new THREE.Uint32BufferAttribute(
        [
          ...outside,
          ...indexedQuad(glassStart),
          ...indexedQuad(wallStart),
          ...outside,
        ],
        1,
      ),
    );
    geometry.addGroup(0, 3, 2);
    geometry.addGroup(3, 6, 0);
    geometry.addGroup(9, 6, 1);
    geometry.addGroup(15, 3, 2);
    geometry.setDrawRange(3, 12);

    const mesh: DrawRangeMesh = new DrawRangeMesh(geometry, [
      new THREE.MeshBasicMaterial({ name: "glass", transparent: true }),
      new THREE.MeshBasicMaterial({ name: "wall" }),
      new THREE.MeshBasicMaterial({ name: "outside range" }),
    ]);
    mesh.name = "panels";
    const scene: THREE.Scene = InspectionScene.scene(mesh);
    const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
      60,
      1,
      0.1,
      10,
    );
    const pick: IAutoMovieInspectionPick = AutoMovieRenderInspection.pick({
      scene,
      camera,
      point: { u: 0.4, v: 0.6 },
    });
    assert.deepEqual(pick.hits.map(
        (hit: IAutoMovieInspectionPickHit): [string | null, boolean] => [
          hit.material,
          hit.opaque,
        ],
      ),
      [
        ["glass", false],
        ["wall", true],
      ],
    );
    InspectionScene.close(
      "picked depths",
      pick.hits.map((hit: IAutoMovieInspectionPickHit): number => hit.depth),
      [0.25, 0.5],
    );
    assert.deepEqual(mesh.reads, [
      glassStart,
      glassStart + 1,
      glassStart + 2,
      glassStart + 3,
      wallStart,
      wallStart + 1,
      wallStart + 2,
      wallStart + 3,
    ]);

    function measure(
      triangleBudget: number,
    ): IAutoMovieResult<AutoMovieRenderInspectionCamera.INearSurface, IAutoMovieNearSurfaceError, null> {
      return AutoMovieRenderInspectionCamera.measureNearSurface({
        scene,
        camera,
        subjects: [],
        distance: 1,
        triangleBudget,
      });
    }
    mesh.reads.length = 0;
    const stopped = measure(1);
    assert.ok(!stopped.success && stopped.value === null);
    assert.equal(stopped.errors[0]?.cause, "over-budget");
    assert.equal(stopped.errors[0]?.reason, "Reading the posed surfaces needs more than 1 triangles.");
    assert.deepEqual(mesh.reads, []);
    const near: IAutoMovieResult<AutoMovieRenderInspectionCamera.INearSurface, IAutoMovieNearSurfaceError, null> = measure(2);
    if (!near.success) throw new Error(near.errors[0]!.reason);
    assert.ok(near.value !== null);
    assert.deepEqual([near.value.triangles, near.value.fraction],
      [2, 1],
    );
    assert.deepEqual(mesh.reads, [
      wallStart,
      wallStart + 1,
      wallStart + 2,
      wallStart + 3,
    ]);
  });

  class DrawRangeMesh extends THREE.Mesh {
    public readonly reads: number[] = [];

    public override getVertexPosition(
      index: number,
      target: THREE.Vector3,
    ): THREE.Vector3 {
      this.reads.push(index);
      return super.getVertexPosition(index, target);
    }
  }
});
