import assert from "node:assert/strict";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  AutoMovieClinicalAxis,
  AutoMovieHumanoidBone,
  IAutoMovieCaptureInstant,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanSkinInstance,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieJointPose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
} from "@automovie/interface";
import {
  AutoMovieRenderPreparedModel,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderModelInstance,
  type IAutoMovieRenderPreparedModel,
} from "@automovie/render";
import * as THREE from "three";
import { test } from "vitest";

import { prepareHumanSkin } from "../internal/skin-rig/prepareHumanSkin";
import { createHumanSkinTubeFace } from "../internal/test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../internal/test/skin-rig/createHumanSkinTubeFrames";
import { createHumanSkinTubeMesh } from "../internal/test/skin-rig/createHumanSkinTubeMesh";
import { buildHumanCaptureContactMatrix } from "./buildHumanCaptureContactMatrix";
import { humanCaptureSeatedKnees } from "./humanCaptureSeatedKnees";
import { humanCaptureSphereDistance } from "./humanCaptureSphereDistance";

interface IContactView {
  camera: THREE.PerspectiveCamera;
  matrix: IAutoMovieRenderDrawScene;
  instance: IAutoMovieRenderModelInstance;
  prepared: IAutoMovieHumanPreparedSkin;
}

function createContactView(): IContactView {
  const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
    createHumanSkinTubeMesh(),
    createHumanSkinTubeFrames(),
    { ...createHumanSkinTubeFace(), contact: false },
  );
  const template: IAutoMovieRenderPreparedModel =
    AutoMovieRenderPreparedModel.prepare(prepared.model);
  const instance: IAutoMovieRenderModelInstance = template.instantiate(
    prepared.jointAxes,
    prepared.restFrames,
  );
  const root: THREE.Group = new THREE.Group();
  root.rotation.y = -Math.PI / 2;
  root.add(instance.model.object);
  const scene: THREE.Scene = new THREE.Scene();
  scene.add(root);
  root.updateMatrixWorld(true);
  const bounds: THREE.Box3 = new THREE.Box3().setFromObject(root);
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(35, 1);
  const matrix: IAutoMovieRenderDrawScene = buildHumanCaptureContactMatrix({
    person: "tube",
    prepared,
    instance,
    root,
    scene,
    camera,
    centre: bounds.getCenter(new THREE.Vector3()),
    neutralDistance: humanCaptureSphereDistance(
      bounds.getSize(new THREE.Vector3()).length() / 2,
    ),
    raster: 128,
    dispose: (): void => {
      instance.dispose();
      template.dispose();
    },
  });
  return { matrix, instance, prepared, camera };
}

/**
 * @evidence contracts/development/common.md#meaningful-documentation A close view must keep the extent of each contact visible.
 * @evidence contracts/development/testing.md#behavioral-verification Project both shoulders and the flexed elbow, wrist, finger ends and jaw into each elbow view. Check the seated and reaching landmarks in their own views.
 * @evidence contracts/development/testing.md#independent-expectations The square viewport spans normalized coordinates from minus one to one. An anterior chest contact is visible from in front of the shoulders, while an overhead view places the head between the camera and chest.
 */
test("the seated and reaching views retain the contact landmarks", async (): Promise<void> => {
  const { matrix, instance, camera }: IContactView = createContactView();
  const clipped: string[] = [];
  try {
    for (const [frame, instant] of matrix.instants!.entries()) {
      const [pose]: string[] = instant.label.split(" | ");
      const arm: boolean = pose === "arm-across-chest";
      const elbow: boolean = pose === "elbow-deep-flexion";
      if (!arm && !elbow && pose !== "seated-thighs-together" && pose !== "legs-crossed")
        continue;
      await matrix.seek(frame);
      if (arm) {
        const chest: THREE.Vector3 = instance.model.bones.get("upperChest")!
          .getWorldPosition(new THREE.Vector3());
        if (camera.position.z <= chest.z)
          clipped.push(instant.label + " behind head");
      }
      const landmarks: readonly AutoMovieHumanoidBone[] = arm
        ? ["rightUpperArm", "rightLowerArm", "rightHand", "rightMiddleDistal", "leftUpperArm"]
        : elbow
          ? [
              "rightUpperArm", "rightLowerArm", "rightHand", "rightIndexDistal",
              "rightMiddleDistal", "jaw", "leftUpperArm",
            ]
          : ["hips", "leftLowerLeg", "rightLowerLeg"];
      for (const bone of landmarks) {
        const point: THREE.Vector3 = instance.model.bones.get(bone)!
          .getWorldPosition(new THREE.Vector3()).project(camera);
        if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1)
          clipped.push(instant.label + " " + bone);
      }
    }
    assert.deepEqual(clipped, []);
  } finally {
    matrix.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation A knee may reach the midline exactly at the hip's medial limit.
 * @evidence contracts/development/testing.md#behavioral-verification Place both medial knee surfaces on the same sagittal triangle and allow only outward swing.
 * @evidence contracts/development/testing.md#independent-expectations With the triangle already at the midline, hip flexion keeps both surfaces there without abduction.
 */
test("a seated knee can meet the other at the medial limit", (): void => {
  const { matrix, prepared }: IContactView = createContactView();
  try {
    const joints: IAutoMovieJointPose[] = humanCaptureSeatedKnees(
      {
        ...prepared,
        bodyMesh: {
          ...prepared.bodyMesh,
          positions: [-1, 0, 0, 1, 0, 0, 0, 2, 0],
          indices: [0, 1, 2],
        },
      },
      (
        _bone: AutoMovieHumanoidBone,
        _axis: AutoMovieClinicalAxis,
        end: "min" | "max",
      ): number => end === "min" ? 0 : 70,
      90,
    );
    assert.deepEqual(
      joints.filter((joint: IAutoMovieJointPose): boolean =>
        joint.bone.endsWith("UpperLeg"),
      ).map((joint: IAutoMovieJointPose): number | null => joint.abduction),
      [0, 0],
    );
  } finally {
    matrix.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation Only the crossed seat exchanges the sides of the knees.
 * @evidence contracts/development/testing.md#behavioral-verification Seek both seated views and measure the knee separation parallel to the hip line.
 * @evidence contracts/development/testing.md#independent-expectations Knees together are closer than the hips and stay on their own sides. With the right thigh over the left, the right knee is higher and across the other knee.
 */
test("the two seated poses distinguish adjacent and crossed knees", async (): Promise<void> => {
  const { matrix, instance }: IContactView = createContactView();
  function span(segment: "UpperLeg" | "LowerLeg"): THREE.Vector3 {
    const left: THREE.Vector3 = instance.model.bones
      .get(`left${segment}`)!.getWorldPosition(new THREE.Vector3());
    return instance.model.bones
      .get(`right${segment}`)!.getWorldPosition(new THREE.Vector3()).sub(left);
  }
  try {
    for (const pose of ["seated-thighs-together", "legs-crossed"]) {
      const frame: number = matrix.instants!.findIndex(
        (instant: IAutoMovieCaptureInstant): boolean =>
          instant.label === `${pose} | front`,
      );
      assert.ok(frame >= 0);
      await matrix.seek(frame);
      const hips: THREE.Vector3 = span("UpperLeg");
      const knees: THREE.Vector3 = span("LowerLeg");
      const ratio: number = knees.dot(hips) / hips.lengthSq();
      if (pose === "seated-thighs-together")
        assert.ok(ratio > 0 && ratio < 1, `Knee span in hip widths: ${ratio}`);
      else {
        assert.ok(ratio < 0);
        assert.ok(knees.y > 0);
      }
    }
  } finally {
    matrix.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation A palm on the cheek should aim up the face, avoiding a backward reach through the ear.
 * @evidence contracts/development/testing.md#behavioral-verification Seek the cheek pose, then measure the axis from the wrist to the middle knuckle in the viewer.
 * @evidence contracts/development/testing.md#independent-expectations The knuckle above a vertical wrist must share its horizontal position to the film contact resolution.
 */
test("the cheek reach points the palm up toward the temple", async (): Promise<void> => {
  const { matrix, instance }: IContactView = createContactView();
  try {
    const frame: number = matrix.instants!.findIndex(
      (instant: IAutoMovieCaptureInstant): boolean =>
        instant.label === "hand-on-cheek | front",
    );
    assert.ok(frame >= 0);
    await matrix.seek(frame);
    const wrist: THREE.Vector3 = instance.model.bones.get("rightHand")!
      .getWorldPosition(new THREE.Vector3());
    const axis: THREE.Vector3 = instance.model.bones.get("rightMiddleProximal")!
      .getWorldPosition(new THREE.Vector3()).sub(wrist);
    assert.ok(axis.y > 0);
    assert.ok(
      Math.hypot(axis.x, axis.z) <= AutoMovieEngineFilmTolerance.REFINEMENT,
      String(axis.toArray()),
    );
  } finally {
    matrix.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation The two reaching poses bring the right hand to the face and across the chest.
 * @evidence contracts/development/testing.md#behavioral-verification Seek each view and inspect the posed triangle pairs with correction disabled.
 * @evidence contracts/development/testing.md#independent-expectations A hand laid on the body has positive contact area in the named region under the film refinement rule. The reported depth is the larger of the two directed depths. Only positive depths identify a vertex.
 */
test("the contact survey reaches the cheek and opposite chest", async (): Promise<void> => {
  const { matrix, camera }: IContactView = createContactView();
  const missed: string[] = [];
  try {
    for (const [pose, regions] of [
      ["hand-on-cheek", ["head", "jaw"]],
      ["arm-across-chest", ["upperChest", "chest", "leftShoulder", "leftUpperArm"]],
    ] as const) {
      const frame: number = matrix.instants!.findIndex(
        (instant: IAutoMovieCaptureInstant): boolean =>
          instant.label === `${pose} | front`,
      );
      assert.ok(frame >= 0);
      await matrix.seek(frame);
      const audit: IAutoMovieInspectionDiagnostics = matrix.inspectPlaced!({
        time: { filmTime: frame },
        scene: matrix.scene,
        camera,
        width: matrix.width,
        height: matrix.height,
        mode: "capture",
      });
      const reached: IAutoMovieInspectionDiagnostics.IFinding | undefined = audit.findings.find(
        (finding: IAutoMovieInspectionDiagnostics.IFinding): boolean =>
          regions.some((region: string): boolean =>
            finding.key === `${pose}:rightHand|${region}` ||
            finding.key === `${pose}:${region}|rightHand`,
          ) && finding.code !== "apart",
      );
      if (reached === undefined) {
        missed.push(pose);
        continue;
      }
      const measures: readonly IAutoMovieInspectionDiagnostics.IMeasurement[] =
        reached.witness?.measurements ?? [];
      const depths: number[] = [];
      for (const side of ["first", "second"]) {
        const directional: IAutoMovieInspectionDiagnostics.IMeasurement | undefined =
          measures.find(
            (item: IAutoMovieInspectionDiagnostics.IMeasurement): boolean =>
              item.name === side + " region depth",
          );
        assert.equal(directional?.unit, "m");
        assert.ok(typeof directional?.value === "number");
        depths.push(directional.value);
        const vertex: IAutoMovieInspectionDiagnostics.IMeasurement | undefined =
          measures.find(
            (item: IAutoMovieInspectionDiagnostics.IMeasurement): boolean =>
              item.name === side + " region vertex",
          );
        assert.equal(vertex !== undefined, directional.value > 0);
        if (vertex) assert.ok(Number.isInteger(vertex.value));
      }
      assert.equal(Math.max(...depths), reached.witness?.rank);
    }
    assert.deepEqual(missed, []);
  } finally {
    matrix.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation Both neutral views show the entire body.
 * @evidence contracts/development/testing.md#behavioral-verification Project the rendered skin's vertices through the camera after seeking each neutral view.
 * @evidence contracts/development/testing.md#independent-expectations The open normalized device cube bounds the visible interior independently of the camera distance calculation.
 */
test("neutral contact views contain the entire skin", async (): Promise<void> => {
  const { matrix, camera, instance }: IContactView = createContactView();
  try {
    for (const view of ["front", "right"]) {
      const frame: number = matrix.instants!.findIndex(
        (instant: IAutoMovieCaptureInstant): boolean =>
          instant.label === `neutral | ${view}`,
      );
      assert.ok(frame >= 0);
      await matrix.seek(frame);
      const point: THREE.Vector3 = new THREE.Vector3();
      let extent: number = 0;
      instance.model.object.traverse((mesh: THREE.Object3D): void => {
        if (!(mesh instanceof THREE.Mesh)) return;
        const count: number = mesh.geometry.attributes.position.count;
        for (let vertex: number = 0; vertex < count; ++vertex) {
          mesh.getVertexPosition(vertex, point).applyMatrix4(mesh.matrixWorld).project(camera);
          extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y), Math.abs(point.z));
        }
      });
      assert.ok(extent > 0 && extent < 1, `${view} extent ${extent}`);
    }
  } finally {
    matrix.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation Both arms return to the sides of the trunk in frontal adduction.
 * @evidence contracts/development/testing.md#behavioral-verification Seek the rendered contact view and read the shoulder and elbow centres in the same world frame.
 * @evidence contracts/development/testing.md#independent-expectations Kapandji, The Shoulder, Fig. 4, defines the frontal endpoint with the humeri vertical. Each elbow must therefore have zero horizontal offset from its shoulder. One nanometre allows for floating-point joint composition.
 */
test("frontal adduction keeps both elbows below their own shoulders", async (): Promise<void> => {
  const { matrix, instance }: IContactView = createContactView();
  try {
    const frame: number = matrix.instants!.findIndex(
      (instant: IAutoMovieCaptureInstant): boolean =>
        instant.label === "arms-adducted | front",
    );
    assert.ok(frame >= 0);
    await matrix.seek(frame);
    for (const side of ["left", "right"] as const) {
      const shoulder: THREE.Vector3 = instance.model.bones
        .get(`${side}UpperArm`)!.getWorldPosition(new THREE.Vector3());
      const elbow: THREE.Vector3 = instance.model.bones
        .get(`${side}LowerArm`)!.getWorldPosition(new THREE.Vector3());
      const delta: THREE.Vector3 = elbow.sub(shoulder);
      assert.ok(delta.y < 0);
      assert.ok(
        Math.hypot(delta.x, delta.z) < 1e-9,
        `${side} arm offset ${delta.toArray()}`,
      );
    }
  } finally {
    matrix.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation A missing focus must not reuse a previous camera target.
 * @evidence contracts/development/testing.md#behavioral-verification A view loses its hips anchor after a successful seek.
 * @evidence contracts/development/testing.md#independent-expectations The squat view frames the hips and must name that unavailable joint.
 */
test("squat contact view reports a missing hips anchor", async (): Promise<void> => {
  const { matrix, instance }: IContactView = createContactView();
  try {
    const frame: number = matrix.instants!.findIndex(
      (instant: IAutoMovieCaptureInstant): boolean =>
        instant.label === "deep-squat | front",
    );
    assert.ok(frame >= 0);
    await matrix.seek(frame);
    const bones: Map<AutoMovieHumanoidBone, THREE.Object3D> =
      new Map(instance.model.bones);
    bones.delete("hips");
    instance.model.bones = bones;
    await assert.rejects(async (): Promise<void> => {
      await matrix.seek(frame);
    }, /hips/);
  } finally {
    matrix.dispose();
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation The speech view returns to the same jaw articulation after silence and neutral.
 * @evidence contracts/development/testing.md#behavioral-verification The view seeks between a viseme and rest on a prepared polygon skin, independently of contact correction.
 * @evidence contracts/development/testing.md#independent-expectations The jaw of a separate Human pose instance is the measurement reference. Quaternion alignment ignores sign and allows double rounding.
 */
test("contact views place the measured jaw during speech and on return to rest", async (): Promise<void> => {
  const { matrix, instance, prepared }: IContactView = createContactView();
  const probe: IAutoMovieHumanSkinInstance = prepared.instantiate();
  try {
    for (const name of ["viseme_aa", "viseme_sil", "neutral", "viseme_aa"]) {
      const frame: number = matrix.instants!.findIndex(
        (instant: IAutoMovieCaptureInstant): boolean =>
          instant.label === `${name} | front`,
      );
      assert.ok(frame >= 0, `Missing front contact view of ${name}`);
      await matrix.seek(frame);
      if (name === "viseme_sil") matrix.marks!(frame);
      assert.ok(
        probe.patch({
          expressionWeights: { viseme_aa: name === "viseme_aa" ? 1 : 0 },
        }).success,
      );
      const expected: IAutoMovieQuaternion = probe
        .resolvedBones()
        .find(
          (bone: IAutoMovieResolvedBone): boolean => bone.bone === "jaw",
        )!.localRotation;
      const actual: THREE.Quaternion =
        instance.model.bones.get("jaw")!.quaternion;
      // Unit quaternion dot product is one up to sign and double rounding.
      assert.ok(
        1 -
          Math.abs(
            actual.dot(
              new THREE.Quaternion(
                expected.x,
                expected.y,
                expected.z,
                expected.w,
              ),
            ),
          ) <
          1e-12,
        name,
      );
    }
  } finally {
    probe.dispose();
    matrix.dispose();
  }
});
