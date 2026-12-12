import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModel, IAutoMovieModelPart } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import { buildInstancedPolygonActors } from "../instanced-polygon/buildInstancedPolygonActors";
import { evaluateInstancedTrackPose } from "../instanced-polygon/evaluateInstancedTrackPose";
import type { IInstancedPolygonActorInput } from "../instanced-polygon/IInstancedPolygonActorInput";
import type { IInstancedPolygonTrack } from "../instanced-polygon/IInstancedPolygonTrack";
import { buildHumanPolygon } from "../polygon-body/buildHumanPolygon";
import { buildSceneModel } from "../scene-assembly/buildSceneModel";
import { createHumanPolygonFixture } from "../test/human/createHumanPolygonFixture";
import { createPartSkinnedTubeModel } from "../test/render/createPartSkinnedTubeModel";
import type { IPoseFigure } from "./IPoseFigure";
import { collectPoseCoco18Skeletons } from "./collectPoseCoco18Skeletons";

const fixture: ReturnType<typeof createHumanPolygonFixture> =
  createHumanPolygonFixture();

/** Hide every mesh, as the pose pass does before it draws. */
function hideMeshes(scene: THREE.Scene): void {
  scene.traverse((object: THREE.Object3D): void => {
    if ((object as THREE.Mesh).isMesh === true) object.visible = false;
  });
}

/** A track holding the fixture's pose, its root walking +X at 1 m/s. */
function walkingTrack(order: readonly string[]): IInstancedPolygonTrack {
  const rows: number = order.length + 1;
  const values: Float64Array = new Float64Array(4 * rows * 8);
  const posed: Map<string, (typeof fixture.posed)[number]> = new Map(
    fixture.posed.map(
      (
        placement: (typeof fixture.posed)[number],
      ): [string, (typeof fixture.posed)[number]] => [placement.bone, placement],
    ),
  );
  for (let frame: number = 0; frame < 4; ++frame) {
    for (let row: number = 0; row < order.length; ++row) {
      const placement: (typeof fixture.posed)[number] = posed.get(order[row]!)!;
      values.set(
        [
          placement.position.x, placement.position.y, placement.position.z, 0,
          placement.rotation.x, placement.rotation.y, placement.rotation.z, placement.rotation.w,
        ],
        (frame * rows + row) * 8,
      );
    }
    // A quarter turn about +Y, so the root row's rotation is read too.
    values.set(
      [frame / 4, 0, 0, 0, 0, Math.SQRT1_2, 0, Math.SQRT1_2],
      (frame * rows + order.length) * 8,
    );
  }
  return { rate: 4, start: 0, frames: 4, offsets: [0], order, values };
}

describe("collectPoseCoco18Skeletons", (): void => {
  test("reads a polygon drawing's joints where its pose placed them", (): void => {
    const drawing: ReturnType<typeof buildHumanPolygon> =
      buildHumanPolygon(fixture);
    const mirrored: ReturnType<typeof buildHumanPolygon> =
      buildHumanPolygon(fixture);
    const scene: THREE.Scene = new THREE.Scene();
    try {
      drawing.object.position.set(2, 0, -1);
      // A floor reflection of the same figure.
      mirrored.object.scale.set(1, -1, 1);
      scene.add(drawing.object, mirrored.object);
      scene.updateMatrixWorld(true);
      hideMeshes(scene);
      const figures: IPoseFigure[] = collectPoseCoco18Skeletons(scene);
      assert.deepEqual(
        figures.map((figure: IPoseFigure): 1 | -1 => figure.handedness),
        [1, -1],
      );
      const [figure] = figures;
      // The fixture's joints the pose derivation reads.
      for (const bone of [
        "head",
        "leftUpperArm",
        "rightHand",
        "leftLowerLeg",
        "leftIndexProximal",
      ] as const)
        assert.deepEqual(
          figure!.bones.get(bone),
          new THREE.Vector3().setFromMatrixPosition(
            drawing.bones.get(bone)!.matrixWorld,
          ),
          bone,
        );
      // Only the bones the pose derivation reads are collected.
      assert.equal(figure!.bones.has("hips"), false);
      assert.equal(figure!.bones.has("chest"), false);
    } finally {
      drawing.dispose();
      mirrored.dispose();
    }
  });

  test("skips a figure under a group the production hid", (): void => {
    const shown: ReturnType<typeof buildHumanPolygon> =
      buildHumanPolygon(fixture);
    const hidden: ReturnType<typeof buildHumanPolygon> =
      buildHumanPolygon(fixture);
    const scene: THREE.Scene = new THREE.Scene();
    const offstage: THREE.Group = new THREE.Group();
    offstage.visible = false;
    try {
      offstage.add(hidden.object);
      scene.add(shown.object, offstage);
      scene.updateMatrixWorld(true);
      hideMeshes(scene);
      assert.equal(collectPoseCoco18Skeletons(scene).length, 1);
      offstage.visible = true;
      assert.equal(collectPoseCoco18Skeletons(scene).length, 2);
    } finally {
      shown.dispose();
      hidden.dispose();
    }
  });

  test("reads instanced polygon actors at the second and sample the shader draws", (): void => {
    const sample: ReturnType<typeof buildHumanPolygon> =
      buildHumanPolygon(fixture);
    const order: string[] = [...sample.parts.keys()];
    sample.dispose();
    const tracks: IInstancedPolygonTrack[] = [
      walkingTrack(order),
      walkingTrack(order),
    ];
    const batch: ReturnType<typeof buildInstancedPolygonActors> =
      buildInstancedPolygonActors(
        tracks.map(
          (
            track: IInstancedPolygonTrack,
            i: number,
          ): IInstancedPolygonActorInput => ({
            id: `actor-${i}`,
            geometryKey: "body",
            opening: fixture,
            track,
          }),
        ),
      );
    const scene: THREE.Scene = new THREE.Scene();
    try {
      batch.object.position.set(0, 0, 5);
      scene.add(batch.object);
      batch.update(0.375);
      scene.updateMatrixWorld(true);
      hideMeshes(scene);
      let figures: IPoseFigure[] = collectPoseCoco18Skeletons(scene);
      assert.deepEqual(
        figures.map((figure: IPoseFigure): 1 | -1 => figure.handedness),
        [1, 1],
      );
      const pose: ReturnType<typeof evaluateInstancedTrackPose> =
        evaluateInstancedTrackPose(tracks[0]!, 0.375);
      const hand: THREE.Vector3 = new THREE.Vector3().fromArray(
        pose.parts.find(
          (part: (typeof pose.parts)[number]): boolean =>
            part.bone === "leftHand",
        )!.position,
      );
      // Actor space, then the root row (a quarter turn, 0.375 m along +X),
      // then the batch's own placement.
      const expected: THREE.Vector3 = new THREE.Vector3(
        hand.z + 0.375,
        hand.y,
        -hand.x + 5,
      );
      assert.ok(
        figures[0]!.bones.get("leftHand")!.distanceTo(expected) < 1e-12,
        `${figures[0]!.bones.get("leftHand")!.toArray()} vs ${expected.toArray()}`,
      );
      // A mirrored batch mirrors every actor it draws.
      batch.object.scale.set(-1, 1, 1);
      scene.updateMatrixWorld(true);
      figures = collectPoseCoco18Skeletons(scene);
      assert.deepEqual(
        figures.map((figure: IPoseFigure): 1 | -1 => figure.handedness),
        [-1, -1],
      );
      batch.dispose();
      assert.deepEqual(collectPoseCoco18Skeletons(scene), []);
    } finally {
      batch.dispose();
    }
  });

  test("reads a skinned skeleton once across the meshes sharing it", (): void => {
    const head: THREE.Bone = new THREE.Bone();
    head.name = "head";
    head.position.set(0, 1.6, 0);
    const skeleton: THREE.Skeleton = new THREE.Skeleton([head]);
    const geometry: THREE.BoxGeometry = new THREE.BoxGeometry();
    const material: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
    const scene: THREE.Scene = new THREE.Scene();
    try {
      const body: THREE.SkinnedMesh = new THREE.SkinnedMesh(geometry, material);
      const hair: THREE.SkinnedMesh = new THREE.SkinnedMesh(geometry, material);
      body.add(head);
      body.bind(skeleton);
      hair.bind(skeleton);
      scene.add(body, hair);
      scene.updateMatrixWorld(true);
      hideMeshes(scene);
      assert.deepEqual(collectPoseCoco18Skeletons(scene), [
        {
          bones: new Map([["head", new THREE.Vector3(0, 1.6, 0)]]),
          handedness: 1,
        },
      ]);
      // A mirrored skin's head bone carries the mirror.
      body.scale.set(1, 1, -1);
      scene.updateMatrixWorld(true);
      assert.deepEqual(
        collectPoseCoco18Skeletons(scene).map(
          (figure: IPoseFigure): 1 | -1 => figure.handedness,
        ),
        [-1],
      );
    } finally {
      geometry.dispose();
      material.dispose();
    }
  });

  test("reads no figure from a part skin whose parts spell humanoid bones", (): void => {
    // A quadruped's part ids may spell humanoid bones without being them.
    const model: IAutoMovieModel = createPartSkinnedTubeModel();
    const [tube, lower, upper]: IAutoMovieModelPart[] = model.parts;
    assert(
      tube !== undefined &&
        lower !== undefined &&
        upper !== undefined &&
        tube.geometry.type === "mesh" &&
        tube.geometry.mesh.partSkin !== undefined,
    );
    lower.id = "neck";
    upper.id = "head";
    tube.geometry.mesh.partSkin.joints = ["neck", "head"];
    const built: IAutoMovieRenderModelObject = buildSceneModel(model);
    const scene: THREE.Scene = new THREE.Scene();
    scene.add(built.object);
    scene.updateMatrixWorld(true);
    hideMeshes(scene);
    assert.deepEqual(collectPoseCoco18Skeletons(scene), []);
  });
});
