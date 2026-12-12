import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "vitest";
import { AutoMovieEngineModelValidation } from "@automovie/engine";
import type {
  IAutoMovieConstructionRealization,
  IAutoMovieHelperPose,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieHumanSkinInstance,
  IAutoMovieHumanSkinInstanceSnapshot,
  IAutoMovieHumanSkinPoint,
  IAutoMovieHumanSkinPreparationStage,
  IAutoMovieHumanToothPlacement,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMeshSkin,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieHumanPreparedSkin } from "../../skeleton/AutoMovieHumanPreparedSkin";
import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../test/skin-rig/createHumanSkinTubeFrames";
import { createHumanSkinTubeMesh } from "../test/skin-rig/createHumanSkinTubeMesh";
import { createHumanSkinInstance } from "./createHumanSkinInstance";
import { groupCoincidentHumanSkinVertices } from "./groupCoincidentHumanSkinVertices";
import { humanJawAngles } from "./humanJawAngles";
import { prepareHumanSkin } from "./prepareHumanSkin";
import { smoothHumanSkinWeights } from "./smoothHumanSkinWeights";

/** Read a target's position delta at a vertex from its sparse or dense form. */
function targetDelta(
  target: IAutoMovieMeshMorphTarget,
  vertex: number,
): [number, number, number] {
  const k: number =
    target.indices === undefined || target.indices === null
      ? vertex
      : target.indices.indexOf(vertex);
  if (k === -1) return [0, 0, 0];
  return [
    target.positions[3 * k]!,
    target.positions[3 * k + 1]!,
    target.positions[3 * k + 2]!,
  ];
}

/**
 * Build a synthetic closed-form multi-owner mesh with bilateral mirrors,
 * cross-owner seam duplicates at every major junction, and distinct upper/lower
 * lip vertices.
 */
function syntheticMesh(
  scale: number = 1,
): Pick<
  IAutoMovieConstructionRealization.IMesh,
  "positions" | "indices" | "coordinates" | "owners"
> {
  const owners: string[] = [
    "trunk",
    "arm",
    "arm.mirror",
    "hand",
    "hand.mirror",
    "finger.index",
    "finger.index.mirror",
    "leg",
    "leg.mirror",
    "foot",
    "foot.mirror",
    "auricle",
    "auricle.mirror",
  ];
  const ownerId = (name: string): number => owners.indexOf(name);
  const positions: number[] = [];
  const coordinates: number[] = [];
  const indices: number[] = [];

  function addVert(
    owner: string,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
  ): number {
    const idx: number = positions.length / 3;
    positions.push(x * scale, y * scale, z * scale);
    coordinates.push(ownerId(owner), a, b);
    return idx;
  }

  function addTri(a: number, b: number, c: number): void {
    indices.push(a, b, c);
  }

  // Bilateral armscye seam duplicates: trunk (v0) and arm (v1) share exact position.
  const shTrunkL = addVert("trunk", 0.04, 1.34, 0.14, 440, 0);
  const shArmL = addVert("arm", 0.04, 1.34, 0.14, 0, 0);
  const elArmL = addVert("arm", 0.04, 1.1, 0.29, 250, 0);
  const wrArmL = addVert("arm", 0.12, 0.96, 0.41, 430, 0);
  const wrHandL = addVert("hand", 0.12, 0.96, 0.41, 0, 0);
  const idxWebHandL = addVert("hand", 0.185, 0.925, 0.44, 100, 0);
  const idxWebDigL = addVert("finger.index", 0.185, 0.925, 0.44, 0, 0);
  const idxTipL = addVert("finger.index", 0.23, 0.87, 0.45, 80, 0);

  // Exact right-side mirrors
  const shTrunkR = addVert("trunk", 0.04, 1.34, -0.14, 440, Math.PI);
  const shArmR = addVert("arm.mirror", 0.04, 1.34, -0.14, 0, 0);
  const elArmR = addVert("arm.mirror", 0.04, 1.1, -0.29, 250, 0);
  const wrArmR = addVert("arm.mirror", 0.12, 0.96, -0.41, 430, 0);
  const wrHandR = addVert("hand.mirror", 0.12, 0.96, -0.41, 0, 0);
  const idxWebHandR = addVert("hand.mirror", 0.185, 0.925, -0.44, 100, 0);
  const idxWebDigR = addVert("finger.index.mirror", 0.185, 0.925, -0.44, 0, 0);
  const idxTipR = addVert("finger.index.mirror", 0.23, 0.87, -0.45, 80, 0);

  // Hip, knee and ankle seam duplicates (left & right)
  const hipTrunkL = addVert("trunk", 0.05, 0.88, 0.1, 0, 0);
  const hipLegL = addVert("leg", 0.05, 0.88, 0.1, 0, 0);
  const kneeLegL = addVert("leg", 0.05, 0.47, 0.11, 430, 0);
  const ankLegL = addVert("leg", 0.04, 0.075, 0.125, 830, 0);
  const ankFootL = addVert("foot", 0.04, 0.075, 0.125, 0, 0);
  const toeFootL = addVert("foot", 0.18, 0.02, 0.13, 180, 0);

  const hipTrunkR = addVert("trunk", 0.05, 0.88, -0.1, 0, Math.PI);
  const hipLegR = addVert("leg.mirror", 0.05, 0.88, -0.1, 0, 0);
  const kneeLegR = addVert("leg.mirror", 0.05, 0.47, -0.11, 430, 0);
  const ankLegR = addVert("leg.mirror", 0.04, 0.075, -0.125, 830, 0);
  const ankFootR = addVert("foot.mirror", 0.04, 0.075, -0.125, 0, 0);
  const toeFootR = addVert("foot.mirror", 0.18, 0.02, -0.13, 180, 0);

  // Upper lip and lower lip vertices touching across the oral fissure (mouthY = 1.509)
  const upperLip = addVert("trunk", 0.1, 1.515, 0, 615, 0);
  const lowerLip = addVert("trunk", 0.1, 1.501, 0, 601, 0);
  const chin = addVert("trunk", 0.095, 1.47, 0, 570, 0);
  const earL = addVert("auricle", 0.0, 1.55, 0.075, 5, 0);
  const earR = addVert("auricle.mirror", 0.0, 1.55, -0.075, 5, 0);

  // Valid non-degenerate triangles
  addTri(shTrunkL, shArmL, elArmL);
  addTri(elArmL, wrArmL, wrHandL);
  addTri(idxWebHandL, idxWebDigL, idxTipL);
  addTri(shTrunkR, shArmR, elArmR);
  addTri(elArmR, wrArmR, wrHandR);
  addTri(idxWebHandR, idxWebDigR, idxTipR);
  addTri(hipTrunkL, hipLegL, kneeLegL);
  addTri(kneeLegL, ankLegL, ankFootL);
  addTri(ankFootL, toeFootL, hipLegL);
  addTri(hipTrunkR, hipLegR, kneeLegR);
  addTri(kneeLegR, ankLegR, ankFootR);
  addTri(ankFootR, toeFootR, hipLegR);
  addTri(upperLip, lowerLip, chin);
  addTri(upperLip, earL, earR);

  return { positions, indices, coordinates, owners };
}

describe("prepareHumanSkin universal anatomical invariants", (): void => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation A contact-free preparation reports each completed stage in order, independently of the observer.
   * @evidence contracts/development/testing.md#behavioral-verification Compare stage notifications with the prepared record while changing the observer's local copies.
   * @evidence contracts/development/testing.md#independent-expectations The skeleton comes first, assembly last, and a disabled contact bake takes no lap.
   */
  test("stage progress preserves the measured times and reports only executed stages", (): void => {
    const events: IAutoMovieHumanSkinPreparationStage[] = [];
    const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
      syntheticMesh(),
      createHumanSkinTubeFrames(),
      {
        ...createHumanSkinTubeFace(),
        contact: false,
        onContactProgress: (): never => assert.fail("Contact is disabled"),
        onStage: (stage: IAutoMovieHumanSkinPreparationStage): void => {
          events.push({ ...stage });
          stage.milliseconds = -1;
        },
      },
    );
    assert.deepEqual(events, prepared.stages);
    assert.equal(events[0]!.stage, "skeleton");
    assert.equal(events.at(-1)!.stage, "model");
    for (const event of events) {
      assert.notEqual(event.stage, "contact");
      assert.ok(event.milliseconds >= 0);
    }
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A partial skin can supply an isolated rigid eye without a mirrored piece.
   * @evidence contracts/development/testing.md#behavioral-verification A lone globe survives preparation and rigid placement at rest.
   * @evidence contracts/development/testing.md#independent-expectations The unmirrored eye belongs to the right bone and stays on its input coordinates at rest.
   */
  test("prepares a single right globe without a left piece", (): void => {
    const positions: number[] = [0.08, 1.58, 0.032, 0.09, 1.58, 0.032, 0.08, 1.59, 0.032];
    const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
      syntheticMesh(),
      createHumanSkinTubeFrames(),
      {
        ...createHumanSkinTubeFace(),
        eyePieces: [{ name: "eye.globe", positions, indices: [0, 1, 2] }],
      },
    );
    assert.equal(prepared.eyeMeshes.length, 1);
    assert.equal(prepared.eyeMeshes[0]!.bone, "rightEye");
    const instance: IAutoMovieHumanSkinInstance = prepared.instantiate();
    const globe: Float64Array = instance.partPositions("eye.globe");
    for (let i: number = 0; i < positions.length; ++i)
      assert.ok(Math.abs(globe[i]! - positions[i]!) < 1e-12);
    instance.dispose();
  });

  test("derives all 55 humanoid bones + 6 roll helpers and passes model admission", (): void => {
    const prepared = prepareHumanSkin(syntheticMesh(1), createHumanSkinTubeFrames(1), {
      ...createHumanSkinTubeFace(1),
      revision: "synth-v1",
      eyePieces: [
        {
          name: "eye.globe",
          positions: [0.08, 1.58, 0.032, 0.09, 1.58, 0.032, 0.08, 1.59, 0.032],
          indices: [0, 1, 2],
        },
        {
          name: "eye.globe.mirror",
          positions: [0.08, 1.58, -0.032, 0.09, 1.58, -0.032, 0.08, 1.59, -0.032],
          indices: [0, 1, 2],
        },
      ],
      mouthPieces: [
        "mouth.teeth.upper",
        "mouth.teeth.lower",
        "mouth.gum.upper",
        "mouth.gum.lower",
        "mouth.tongue",
      ].map((name: string) => ({
        name,
        positions: [0.09, 1.52, 0.01, 0.1, 1.52, 0.0, 0.09, 1.53, -0.01],
        indices: [0, 1, 2],
      })),
    });
    assert.equal(prepared.skeleton.bones.length, 55);
    assert.equal(prepared.bodyMesh.skin!.rollHelpers!.length, 6);
    assert.equal(prepared.bodyMesh.skin!.joints.length, 61);
    assert.equal(prepared.eyeMeshes.length, 2);
    assert.equal(prepared.eyeMeshes[0]!.bone, "rightEye");
    assert.equal(prepared.eyeMeshes[1]!.bone, "leftEye");
    // The maxilla carries the upper teeth and gum; the mandible the rest.
    assert.deepEqual(
      prepared.mouthMeshes.map((part) => [part.name, part.bone, part.material]),
      [
        ["mouth.teeth.upper", "head", "human.enamel"],
        ["mouth.teeth.lower", "jaw", "human.enamel"],
        ["mouth.gum.upper", "head", "human.gingiva"],
        ["mouth.gum.lower", "jaw", "human.gingiva"],
        ["mouth.tongue", "jaw", "human.tongue"],
      ],
    );
    // Each part keeps its rest place, skinned wholly to its bone, but the
    // tongue, which its helpers under the jaw share; a lower part slides by
    // each jaw channel's target beyond the joint's turn.
    const tongueHelpers = new Set<string>(
      (prepared.skeleton.helpers ?? [])
        .filter((h) => h.bone.toLowerCase().includes("tongue"))
        .map((h) => h.bone),
    );
    assert.equal(tongueHelpers.size, 11);
    assert.equal(prepared.tongueMotions.length > 0, true);
    for (const part of prepared.mouthMeshes) {
      assert.equal(part.mesh.positions[0], 0.09);
      const skin = part.mesh.skin!;
      assert.equal(skin.joints[0], part.bone);
      for (let v: number = 0; v < skin.weights.length / 4; ++v)
        assert.ok(
          Math.abs(skin.weights.slice(4 * v, 4 * v + 4).reduce((a, b) => a + b) - 1) < 1e-12,
        );
      if (part.name === "mouth.tongue")
        assert.ok(skin.joints.slice(1).every((j) => tongueHelpers.has(j)));
      else {
        assert.deepEqual(skin.joints, [part.bone]);
        assert.ok(skin.weights.every((w, k) => w === (k % 4 === 0 ? 1 : 0)));
      }
      assert.equal((part.mesh.targets?.length ?? 0) > 0, part.bone === "jaw");
    }
    // Every ARKit jaw channel turns the jaw joint; tongueOut moves the tongue
    // helpers.
    assert.deepEqual(
      prepared.model.expressionJoints!
        .filter((j) => j.channel !== "tongueOut")
        .map((j) => [j.channel, j.joint])
        .sort(),
      [
        ["jawForward", "jaw"],
        ["jawLeft", "jaw"],
        ["jawOpen", "jaw"],
        ["jawRight", "jaw"],
      ],
    );
    assert.ok(
      prepared.model.expressionJoints!
        .filter((j) => j.channel === "tongueOut")
        .every((j) => tongueHelpers.has(j.joint)),
    );
    assert.ok(prepared.jaw.reach > 0 && prepared.jaw.protrusion > 0 && prepared.jaw.lateral > 0);
    // Every viseme but sil turns the jaw joint, and the consonants that close
    // the tongue on the roof move its helpers.
    const visemeJoints = prepared.model.visemeJoints!;
    assert.deepEqual(
      [...new Set(visemeJoints.filter((j) => j.joint === "jaw").map((j) => j.viseme))].sort(),
      ["CH", "DD", "E", "FF", "I", "O", "PP", "RR", "SS", "TH", "U", "aa", "kk", "nn"],
    );
    assert.deepEqual(
      [...new Set(visemeJoints.filter((j) => j.joint !== "jaw").map((j) => j.viseme))].sort(),
      ["CH", "DD", "RR", "SS", "TH", "kk", "nn"],
    );
    assert.ok(
      visemeJoints.filter((j) => j.joint !== "jaw").every((j) => tongueHelpers.has(j.joint)),
    );
    // Each viseme keeps its own target on the face.
    const bodyTargets = new Set((prepared.bodyMesh.targets ?? []).map((t) => t.name));
    for (const viseme of ["aa", "PP", "TH", "kk", "U"])
      assert.ok(bodyTargets.has(`viseme_${viseme}`), `viseme_${viseme}`);

    // Passes full engine model validation (including skin weights, roll helpers, and driven targets).
    const validation = AutoMovieEngineModelValidation.validateModel({
      model: prepared.model,
    });
    assert.equal(
      validation.success,
      true,
      `model validation failed: ${JSON.stringify(validation)}`,
    );
  });

  test("zero pose reproduces exact rest mesh and mirrored poses preserve exact bilateral symmetry", (): void => {
    const prepared = prepareHumanSkin(
      syntheticMesh(1),
      createHumanSkinTubeFrames(1),
      createHumanSkinTubeFace(1),
    );
    const inst = prepared.instantiate();
    const restOut = inst.positions();
    for (let i: number = 0; i < restOut.length; ++i) {
      assert.ok(
        Math.abs(restOut[i]! - prepared.bodyMesh.positions[i]!) < 1e-12,
        `zero pose drift at scalar ${i}`,
      );
    }

    // Apply symmetric bilateral pose across arms, elbows, hips, knees, ankles and fingers.
    const symPose: IAutoMoviePose = {
      skeleton: prepared.skeleton.id,
      root: null,
      joints: [
        { bone: "leftUpperArm", flexion: 60, abduction: 80, twist: 40 },
        { bone: "rightUpperArm", flexion: 60, abduction: 80, twist: 40 },
        { bone: "leftLowerArm", flexion: 95, abduction: 0, twist: 50 },
        { bone: "rightLowerArm", flexion: 95, abduction: 0, twist: 50 },
        { bone: "leftUpperLeg", flexion: 75, abduction: 30, twist: -20 },
        { bone: "rightUpperLeg", flexion: 75, abduction: 30, twist: -20 },
        { bone: "leftLowerLeg", flexion: 100, abduction: 0, twist: 0 },
        { bone: "rightLowerLeg", flexion: 100, abduction: 0, twist: 0 },
        { bone: "leftIndexProximal", flexion: 70, abduction: 0, twist: 0 },
        { bone: "rightIndexProximal", flexion: 70, abduction: 0, twist: 0 },
      ],
    };
    const res = inst.applyPose(symPose);
    assert.equal(res.success, true);
    const posed = inst.positions();

    // Paired left/right vertex indices in syntheticMesh: (0,8), (1,9), (2,10), (3,11), (4,12), (5,13), (6,14), (7,15),
    // (16,22), (17,23), (18,24), (19,25), (20,26), (21,27), (31,32).
    const mirrorPairs: readonly [number, number][] = [
      [0, 8],
      [1, 9],
      [2, 10],
      [3, 11],
      [4, 12],
      [5, 13],
      [6, 14],
      [7, 15],
      [16, 22],
      [17, 23],
      [18, 24],
      [19, 25],
      [20, 26],
      [21, 27],
      [31, 32],
    ];
    for (const [l, r] of mirrorPairs) {
      assert.ok(Math.abs(posed[3 * l]! - posed[3 * r]!) < 1e-10, `mirror X pair (${l},${r})`);
      assert.ok(Math.abs(posed[3 * l + 1]! - posed[3 * r + 1]!) < 1e-10, `mirror Y pair (${l},${r})`);
      assert.ok(Math.abs(posed[3 * l + 2]! + posed[3 * r + 2]!) < 1e-10, `mirror Z pair (${l},${r})`);
    }

    // Seam duplicates stay 0.000 mm apart under extreme pose.
    const seamPairs: readonly [number, number][] = [
      [0, 1], // left shoulder
      [3, 4], // left wrist
      [5, 6], // left index web
      [8, 9], // right shoulder
      [11, 12], // right wrist
      [13, 14], // right index web
      [16, 17], // left hip
      [19, 20], // left ankle
      [22, 23], // right hip
      [25, 26], // right ankle
    ];
    for (const [a, b] of seamPairs) {
      const gap = Math.hypot(
        posed[3 * a]! - posed[3 * b]!,
        posed[3 * a + 1]! - posed[3 * b + 1]!,
        posed[3 * a + 2]! - posed[3 * b + 2]!,
      );
      assert.ok(gap < 1e-12, `seam pair (${a},${b}) split by ${gap} m`);
    }

    // Return to neutral restores exact rest coordinates.
    assert.equal(
      inst.applyPose({ skeleton: prepared.skeleton.id, root: null, joints: [] }).success,
      true,
    );
    const restored = inst.positions();
    for (let i: number = 0; i < restored.length; ++i) {
      assert.ok(Math.abs(restored[i]! - prepared.bodyMesh.positions[i]!) < 1e-12);
    }
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A gaze turns the eye and a silent viseme leaves the unrelated smile expression intact.
   * @evidence contracts/development/testing.md#behavioral-verification The posed bone and effective morph weights are read through the skin instance.
   * @evidence contracts/development/testing.md#independent-expectations Bone gaze consumes its channel before rendering, even when a carried shape has the same name.
   */
  test("bone gaze consumes its channel without also driving the carried gaze shape", (): void => {
    const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
      syntheticMesh(),
      createHumanSkinTubeFrames(),
      { ...createHumanSkinTubeFace(), contact: false },
    );
    // Supply matching morph names independently of the synthetic landmarks.
    const targets: IAutoMovieMeshMorphTarget[] = [
      "eyeLookDownLeft",
      "mouthSmileRight",
      "viseme_sil",
    ].map(
      (name: string): IAutoMovieMeshMorphTarget => ({
        name,
        indices: [28],
        positions: [0, 0.001, 0],
        normals: null,
      }),
    );
    const instance: IAutoMovieHumanSkinInstance = createHumanSkinInstance(
      { ...prepared, bodyMesh: { ...prepared.bodyMesh, targets } },
      undefined,
    );
    const eye: number = prepared.restBones.findIndex(
      (bone: IAutoMovieResolvedBone): boolean => bone.bone === "leftEye",
    );
    assert.ok(eye >= 0);
    assert.ok(
      instance.patch({
        expressionWeights: { eyeLookDownLeft: 1, mouthSmileRight: 0.5, viseme_sil: 1 },
      }).success,
    );
    assert.notDeepEqual(
      instance.resolvedBones()[eye]!.worldRotation,
      prepared.restBones[eye]!.worldRotation,
    );
    assert.deepEqual(
      Array.from(instance.morphWeights(), (value: number | undefined): number => value ?? 0),
      [0, 0.5, 0],
    );
    instance.dispose();
  });

  test("upper lip and lower lip keep distinct weights and separate when jaw opens", (): void => {
    const prepared = prepareHumanSkin(
      syntheticMesh(1),
      createHumanSkinTubeFrames(1),
      createHumanSkinTubeFace(1),
    );
    const inst = prepared.instantiate();
    // vertex 28 = upperLip, vertex 29 = lowerLip, vertex 30 = chin
    const restPos = Float64Array.from(inst.positions());
    const res = inst.applyPose({
      skeleton: prepared.skeleton.id,
      root: null,
      joints: [{ bone: "jaw", flexion: 30, abduction: 0, twist: 0 }],
    });
    assert.equal(res.success, true);
    const openPos = inst.positions();
    // The jaw's weight at each lip, which MPFB2's weights carry onto the face.
    const skin = prepared.bodyMesh.skin!;
    const jawWeight = (v: number): number =>
      [0, 1, 2, 3].reduce(
        (sum: number, k: number): number =>
          skin.joints[skin.boneIndices[4 * v + k]!] === "jaw"
            ? sum + skin.weights[4 * v + k]!
            : sum,
        0,
      );
    const lowerDrop = restPos[29 * 3 + 1]! - openPos[29 * 3 + 1]!;
    assert.equal(jawWeight(28), 0, "the upper lip rides the head");
    assert.ok(lowerDrop > 0.015, `lower lip must drop with jaw, dropped ${lowerDrop} m`);
  });

  test("a viseme's weight moves the joints its viseme binds, in place of their channels", (): void => {
    const prepared = prepareHumanSkin(
      syntheticMesh(1),
      createHumanSkinTubeFrames(1),
      createHumanSkinTubeFace(1),
    );
    const flexion = (weights: Record<string, number>): number => {
      const inst = prepared.instantiate();
      assert.equal(inst.patch({ expressionWeights: weights }).success, true);
      const jaw = inst.resolvedBones().find((b) => b.bone === "jaw")!;
      const rest = prepared.restBones.find((b) => b.bone === "jaw")!;
      // The jaw's turn from rest, split into its clinical angles.
      const q = jaw.worldRotation;
      const r = rest.worldRotation;
      return humanJawAngles([
        r.w * q.x - r.x * q.w - r.y * q.z + r.z * q.y,
        r.w * q.y + r.x * q.z - r.y * q.w - r.z * q.x,
        r.w * q.z - r.x * q.y + r.y * q.x - r.z * q.w,
        r.w * q.w + r.x * q.x + r.y * q.y + r.z * q.z,
      ])[0];
    };
    const visemeJoints = prepared.model.visemeJoints!;
    const aa: number = visemeJoints.find((j) => j.viseme === "aa" && j.joint === "jaw")!.flexion!;
    const open: number = prepared.model.expressionJoints!.find((j) => j.channel === "jawOpen")!.flexion!;
    assert.ok(Math.abs(flexion({ viseme_aa: 1 }) - aa) < 1e-6, "aa sets the jaw alone");
    // A held viseme takes the jaw from its channel; a half-spoken one shares it.
    assert.ok(Math.abs(flexion({ viseme_aa: 1, jawOpen: 1 }) - aa) < 1e-6);
    assert.ok(Math.abs(flexion({ viseme_aa: 0.5, jawOpen: 1 }) - (0.5 * aa + 0.5 * open)) < 1e-6);
    assert.ok(Math.abs(flexion({ jawOpen: 1 }) - open) < 1e-6, "the channel alone outside speech");
  });

  test("two interleaved instances pose independently with atomic rollback, disposal and zero warm regen", (): void => {
    const prepared = prepareHumanSkin(
      syntheticMesh(1.12),
      createHumanSkinTubeFrames(1.12),
      createHumanSkinTubeFace(1.12),
    );
    const a = prepared.instantiate();
    const b = prepared.instantiate();

    const snapA0 = a.snapshot();
    assert.equal(
      a.applyPose({
        skeleton: prepared.skeleton.id,
        root: null,
        joints: [{ bone: "leftUpperArm", flexion: 80, abduction: 30, twist: 0 }],
      }).success,
      true,
    );
    assert.equal(
      b.applyPose({
        skeleton: prepared.skeleton.id,
        root: null,
        joints: [{ bone: "rightUpperLeg", flexion: 90, abduction: 0, twist: 0 }],
      }).success,
      true,
    );

    const posA = Float64Array.from(a.positions());
    const posB = Float64Array.from(b.positions());
    // Left elbow (vertex 10, on mirrored -Z left side) moved on A, unchanged on B.
    const diffElbow = Math.hypot(
      posA[30]! - posB[30]!,
      posA[31]! - posB[31]!,
      posA[32]! - posB[32]!,
    );
    assert.ok(diffElbow > 0.1, "instances A and B must differ");

    // Refused updates preserve prior revision and state atomically.
    const revBefore = a.poseRevision;
    const badRom = a.applyPose({
      skeleton: prepared.skeleton.id,
      root: null,
      joints: [{ bone: "leftLowerLeg", flexion: 300, abduction: 0, twist: 0 }],
    });
    assert.equal(badRom.success, false);
    assert.equal(a.poseRevision, revBefore);

    const badPatch = a.patch({
      expressionWeights: { left_elbow_flexion_corrective: 0.5 },
    });
    assert.equal(badPatch.success, false);
    assert.equal(a.poseRevision, revBefore);

    // A weight names an ARKit channel or a morph target; a helper is declared.
    const unknownWeight = a.patch({ expressionWeights: { blink: 1 } });
    assert.equal(unknownWeight.success, false);
    assert.equal(a.poseRevision, revBefore);
    const declared = new Set((prepared.skeleton.helpers ?? []).map((h) => h.bone));
    assert.ok(declared.has("tongueTip"));
    // This fixture has no eye pieces from which to derive lid helpers.
    assert.equal(declared.has("leftUpperLid"), false);
    const undeclaredHelper = a.patch({
      helpers: [
        { bone: "leftUpperLid", flexion: 10, abduction: null, twist: null },
      ],
    });
    assert.equal(undeclaredHelper.success, false);
    assert.equal(a.poseRevision, revBefore);

    // Zero warm anatomy generations or bind preparations across all updates.
    assert.equal(a.stats.anatomyGenerations, 0);
    assert.equal(a.stats.bindPreparations, 0);
    assert.equal(b.stats.anatomyGenerations, 0);
    assert.equal(b.stats.bindPreparations, 0);

    // Restore snapshot brings A back to neutral.
    assert.equal(a.restore(snapA0).success, true);
    const restoredA = a.positions();
    for (let i: number = 0; i < restoredA.length; ++i)
      assert.ok(Math.abs(restoredA[i]! - prepared.bodyMesh.positions[i]!) < 1e-12);

    // Disposal blocks subsequent reads and updates on A without affecting B.
    a.dispose();
    assert.equal(a.disposed, true);
    assert.throws(() => a.positions(), /disposed/);
    assert.equal(a.applyPose(snapA0.pose).success, false);
    assert.equal(b.disposed, false);
    assert.equal(b.positions().length, prepared.bodyMesh.positions.length);
    b.dispose();
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Tests helper scale through updates, snapshots, restore and refused patches.
   * @evidence contracts/development/testing.md#behavioral-verification Exercises the public instance on a synthetic rig with a declared tongue helper.
   * @evidence contracts/development/testing.md#independent-expectations A copied pose retains its scale when the input changes. A zero axis violates the positive scale contract.
   */
  test("copies helper scale and refuses a collapsed axis without changing the pose", (): void => {
    const instance: IAutoMovieHumanSkinInstance = prepareHumanSkin(
      syntheticMesh(),
      createHumanSkinTubeFrames(),
      createHumanSkinTubeFace(),
    ).instantiate();
    const helper: IAutoMovieHelperPose = {
      bone: "tongueTip",
      flexion: null,
      abduction: null,
      twist: null,
      scale: { x: 1.25, y: 0.75, z: 1 },
    };
    const scale: IAutoMovieVector3 = { ...helper.scale! };
    assert.ok(instance.patch({ helpers: [{ ...helper, scale }] }).success);
    scale.x = 0;
    const before: IAutoMovieHumanSkinInstanceSnapshot = instance.snapshot();
    assert.deepEqual(before.pose.helpers?.[0]?.scale, helper.scale);
    assert.equal(instance.patch({ helpers: [{ ...helper, scale }] }).success, false);
    assert.deepEqual(instance.snapshot(), before);
    assert.ok(instance.patch({ helpers: [{ ...helper, scale: null }] }).success);
    assert.equal(instance.snapshot().pose.helpers?.[0]?.scale, null);
    assert.ok(instance.restore(before).success);
    before.pose.helpers![0]!.scale!.y = 1;
    assert.deepEqual(instance.snapshot().pose.helpers?.[0]?.scale, helper.scale);
    instance.dispose();
  });

  test("geodesic harmonic smoothing diffuses across welded seams with zero air-gap bleed and pins rigid zones", (): void => {
    // Two disconnected 10-column dense strips (5 mm edges) separated by a 4 mm air gap:
    // Strip A has a welded seam at column 5 (trunk -> arm) transitioning from bone 0 to bone 1.
    // Strip B sits 4 mm away (same Y/Z) with bone 2 = 1.0 and must receive zero bleed.
    // Vertex at column 0 of Strip A is an auricle (pinned rigid) and must stay bone 0 = 1.0.
    const owners: string[] = ["auricle", "trunk", "arm", "other"];
    const positions: number[] = [];
    const coordinates: number[] = [];
    const indices: number[] = [];
    const boneIndices: number[] = [];
    const weights: number[] = [];

    const addV = (
      ownerIdx: number,
      x: number,
      y: number,
      z: number,
      bone: number,
    ): number => {
      const id: number = positions.length / 3;
      positions.push(x, y, z);
      coordinates.push(ownerIdx, 0, 0);
      boneIndices.push(bone, bone, bone, bone);
      weights.push(1, 0, 0, 0);
      return id;
    };

    // Strip A: 2 rows x 11 columns along Z (step 5 mm), split into two coincident seam verts at col 5.
    const stripA: number[][] = [[], []];
    for (let row: number = 0; row < 2; ++row) {
      const y: number = 1.3 + row * 0.005;
      for (let col: number = 0; col <= 10; ++col) {
        const z: number = 0.1 + col * 0.005;
        const ownerIdx: number = col === 0 ? 0 : col < 5 ? 1 : 2;
        const bone: number = col < 5 ? 0 : 1;
        stripA[row]!.push(addV(ownerIdx, 0, y, z, bone));
      }
    }
    // Add coincident duplicate seam vertices at col 5 (trunk owner, bone 0) to verify 10 um seam welding.
    const seamDup0: number = addV(1, 0, 1.3, 0.1 + 5 * 0.005, 0);
    const seamDup1: number = addV(1, 0, 1.305, 0.1 + 5 * 0.005, 0);
    for (let col: number = 0; col < 10; ++col) {
      const a0: number = stripA[0]![col]!;
      const a1: number = col === 4 ? seamDup0 : stripA[0]![col + 1]!;
      const b0: number = stripA[1]![col]!;
      const b1: number = col === 4 ? seamDup1 : stripA[1]![col + 1]!;
      indices.push(a0, a1, b1, a0, b1, b0);
    }

    // Strip B: disconnected nearby sheet 4 mm away in X, strictly bone 2.
    const stripB: number[][] = [[], []];
    for (let row: number = 0; row < 2; ++row) {
      const y: number = 1.3 + row * 0.005;
      for (let col: number = 0; col <= 10; ++col) {
        const z: number = 0.1 + col * 0.005;
        stripB[row]!.push(addV(3, 0.004, y, z, 2));
      }
    }
    for (let col: number = 0; col < 10; ++col) {
      const a0: number = stripB[0]![col]!;
      const a1: number = stripB[0]![col + 1]!;
      const b0: number = stripB[1]![col]!;
      const b1: number = stripB[1]![col + 1]!;
      indices.push(a0, a1, b1, a0, b1, b0);
    }

    smoothHumanSkinWeights({
      vertexCount: positions.length / 3,
      positions,
      indices,
      coordinates,
      owners,
      coincident: groupCoincidentHumanSkinVertices(positions, 1e5),
      jointCount: 4,
      boneIndices,
      weights,
      pelvisOriginMetres: [0, 0.9, 0],
      targetSigmaMetres: 0.0085,
    });

    const weightOf = (v: number, bone: number): number => {
      let sum: number = 0;
      for (let k: number = 0; k < 4; ++k) {
        if (boneIndices[4 * v + k] === bone) sum += weights[4 * v + k]!;
      }
      return sum;
    };

    // 1. Pinned auricle vertex stays strictly 100% bone 0.
    assert.ok(Math.abs(weightOf(stripA[0]![0]!, 0) - 1) < 1e-6);
    // 2. Coincident seam duplicates at col 5 share identical blended weights.
    const wSeamArm: number = weightOf(stripA[0]![5]!, 1);
    const wSeamTrunk: number = weightOf(seamDup0, 1);
    assert.ok(
      Math.abs(wSeamArm - wSeamTrunk) < 1e-6,
      `welded seam mismatch: ${wSeamArm} vs ${wSeamTrunk}`,
    );
    assert.ok(
      wSeamArm > 0.2 && wSeamArm < 0.85,
      `expected smooth seam transition, got ${wSeamArm}`,
    );
    // 3. Disconnected Strip B stays 100% bone 2 with zero cross-air-gap bleed.
    for (const v of [...stripB[0]!, ...stripB[1]!]) {
      assert.ok(
        Math.abs(weightOf(v, 2) - 1) < 1e-6,
        `air-gap bleed detected on disconnected strip vertex ${v}`,
      );
    }
  });

  test("PSD overhead axilla corrective activates only on its anatomical zone", (): void => {
    const base = syntheticMesh(1);
    const owners: string[] = [...base.owners, "root.arm", "root.arm.mirror"];
    const positions: number[] = [...base.positions];
    const coordinates: number[] = [...base.coordinates];
    const indices: number[] = [...base.indices];

    // Add a blended right axillary vertex right on the 50/50 arm/trunk crossover below GH (y = 1.29, z = 0.188)
    // and a pure-trunk ribcage vertex.
    const axVert: number = positions.length / 3;
    positions.push(0.0, 1.29, 0.188);
    coordinates.push(owners.indexOf("root.arm"), 0, 0);
    const trunkVert: number = positions.length / 3;
    positions.push(0.0, 1.15, 0.08);
    coordinates.push(owners.indexOf("trunk"), 0, 0);
    indices.push(axVert, trunkVert, 30);

    const prepared = prepareHumanSkin(
      { positions, indices, coordinates, owners },
      createHumanSkinTubeFrames(1),
      createHumanSkinTubeFace(1),
    );
    const axTarget = prepared.bodyMesh.targets!.find(
      (t) => t.name === "right_shoulder_overhead_axilla_corrective",
    );
    assert.ok(axTarget !== undefined, "missing overhead axilla corrective");
    // Pure trunk vertex has 0.000 mm axilla corrective delta; blended axillary vertex lifts +Y.
    assert.equal(targetDelta(axTarget, trunkVert)[1], 0);
    assert.ok(
      targetDelta(axTarget, axVert)[1] > 0.005,
      `expected superior axilla lift, got ${targetDelta(axTarget, axVert)[1]}`,
    );
  });

  for (const method of ["linear", "dual-quaternion"] as const)
    /**
     * @evidence contracts/development/common.md#meaningful-documentation Checks every vertex under combined pose and expression for both supported blends.
     * @evidence contracts/development/testing.md#behavioral-verification Locates each vertex in a synthetic surface chart and reads its posed attachment through the instance.
     * @evidence contracts/development/testing.md#independent-expectations At a triangle corner the barycentric interpolation must match the directly skinned vertex within one nanometre.
     */
    test(`${method} skins every located vertex onto its posed and expressed position`, (): void => {
      const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
        createHumanSkinTubeMesh(),
        createHumanSkinTubeFrames(),
        { ...createHumanSkinTubeFace(), method },
      );
      const undriven: IAutoMovieMeshMorphTarget | undefined = (
        prepared.bodyMesh.targets ?? []
      ).find(
        (t: IAutoMovieMeshMorphTarget): boolean =>
          (t.driver ?? null) === null && t.name !== "jawOpen",
      );
      assert.ok(undriven !== undefined, "the tube carries an undriven target");
      const instance: IAutoMovieHumanSkinInstance = prepared.instantiate();
      assert.equal(
        instance.patch({
          joints: [
            { bone: "head", flexion: 20, abduction: 10, twist: -15 },
            { bone: "leftUpperArm", flexion: 70, abduction: 40, twist: 20 },
          ],
          expressionWeights: { jawOpen: 0.6, [undriven.name]: 0.8 },
        }).success,
        true,
      );
      const posed: Float64Array = instance.positions();
      let worst: number = 0;
      for (let v: number = 0; v < posed.length / 3; ++v) {
        const located: IAutoMovieHumanSkinPoint = prepared.locate(
          prepared.coordinate(v),
        );
        const point: IAutoMovieVector3 = instance.skinPoint(located);
        worst = Math.max(
          worst,
          Math.hypot(
            point.x - posed[3 * v]!,
            point.y - posed[3 * v + 1]!,
            point.z - posed[3 * v + 2]!,
          ),
        );
      }
      assert.ok(worst <= 1e-9, `${method}: a vertex skins ${worst} m off its located point`);
      instance.dispose();
    });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation The driven body rig rejects an unenclosed joint on open tubes and replaces roll slots on a closed box.
   * @evidence contracts/development/testing.md#behavioral-verification Check that rest normals precede the body transfer and helper split. Pose an arm with and without contact, resolve every joint index and compare the projected surface before and after decoding.
   * @evidence contracts/development/testing.md#independent-expectations A normalized binding stays inside its final palette. Each joint has one screening radius. The projection must change the unconstrained blend without relying on contact.
   */
  test.each([false, true])("the driven body preserves strain and its joint palette with contact %s", (contact: boolean): void => {
    const frames: Map<string, IAutoMovieHumanSegmentFrame> = createHumanSkinTubeFrames();
    const options: AutoMovieHumanPreparedSkin.IPrepareOptions = {
      ...createHumanSkinTubeFace(),
      bodyRig: true,
      contact,
    };
    assert.throws(
      () => AutoMovieHumanPreparedSkin.prepare(createHumanSkinTubeMesh(), frames, options),
      /joint lies outside the skin|meets no skin/u,
    );
    // Enclose the skeleton with a lateral face just beyond each hand.
    // Project the middle finger onto it so the transfer has a nearby source
    // with an outward normal. The remote corners still require inpainting.
    const finger: IAutoMovieHumanSegmentFrame = frames.get("middle.middle")!;
    const x: number = finger.origin[0] / 1000;
    const y: number = finger.origin[1] / 1000;
    const mesh: IAutoMovieConstructionRealization.IMesh = {
      owners: ["trunk", "hand", "hand.mirror"],
      positions: [
        -0.5, -2, -0.5, 0.5, -2, -0.5, 0.5, 2, -0.5, -0.5, 2, -0.5,
        -0.5, -2, 0.5, 0.5, -2, 0.5, 0.5, 2, 0.5, -0.5, 2, 0.5,
        x, y, -0.5, x, y, 0.5,
      ],
      indices: [
        0, 3, 8, 3, 2, 8, 2, 1, 8, 1, 0, 8,
        4, 5, 9, 5, 6, 9, 6, 7, 9, 7, 4, 9,
        0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6,
        1, 2, 6, 1, 6, 5, 3, 0, 4, 3, 4, 7,
      ],
      coordinates: [
        0, 0, 0, 0, 0, 1, 0, 4000, 1, 0, 4000, 0,
        0, 0, 3, 0, 0, 2, 0, 4000, 2, 0, 4000, 3,
        2, 0, 0, 1, 0, 0,
      ],
    };
    const prepared: IAutoMovieHumanPreparedSkin = AutoMovieHumanPreparedSkin.prepare(
      mesh,
      frames,
      options,
    );
    const skin: IAutoMovieMeshSkin = prepared.bodyMesh.skin!;
    assert.deepEqual(skin.rollHelpers, []);
    if (!contact) assert.equal(prepared.bodyMesh.contact, undefined);
    assert.ok(skin.strain, "Missing body strain");
    assert.equal(skin.strain.maximum, 2);
    assert.equal(skin.strain.radii.length, skin.joints.length);
    assert.ok((prepared.skeleton.drivers?.length ?? 0) > 0);
    const identity: string = AutoMovieHumanPreparedSkin.identity(mesh, frames, options);
    const maximumBytes: number = 64 * 1024 ** 2;
    const bytes: Uint8Array = AutoMovieHumanPreparedSkin.encode(prepared, identity, maximumBytes);
    const headerSize: number = Number(new DataView(bytes.buffer).getBigUint64(0, true));
    const header: Record<string, { dtype?: string }> = JSON.parse(
      new TextDecoder().decode(bytes.subarray(8, 8 + headerSize)),
    );
    assert.ok(Object.entries(header).some(
      ([name, tensor]): boolean => name.startsWith("radii.") && tensor.dtype === "F64",
    ));
    const restored: IAutoMovieHumanPreparedSkin = AutoMovieHumanPreparedSkin.decode(
      bytes,
      identity,
      maximumBytes,
    );
    assert.deepEqual(restored.skeleton.drivers, prepared.skeleton.drivers);
    assert.deepEqual(restored.bodyMesh.skin?.strain, skin.strain);
    const stages: string[] = prepared.stages.map(
      (entry: IAutoMovieHumanSkinPreparationStage): string => entry.stage,
    );
    assert.equal(stages.includes("contact"), contact);
    assert.deepEqual(stages.slice(-2), ["bodyStrain", "model"]);
    const start: number = stages.indexOf("normals");
    assert.deepEqual(stages.slice(start, start + 3), [
      "normals",
      "bodyTransfer",
      "bodyWeights",
    ]);
    assert.ok(!prepared.bodyMesh.targets?.some(
      (target: IAutoMovieMeshMorphTarget): boolean =>
        target.name === "right_shoulder_overhead_axilla_corrective",
    ));
    for (let i: number = 0; i < skin.weights.length; i += 4) {
      let sum: number = 0;
      for (let k: number = i; k < i + 4; ++k) {
        assert.ok(skin.joints[skin.boneIndices[k]!] !== undefined);
        sum += skin.weights[k]!;
      }
      assert.ok(Math.abs(sum - 1) < 1e-12);
    }
    const instance: IAutoMovieHumanSkinInstance = prepared.instantiate();
    const loaded: IAutoMovieHumanSkinInstance = restored.instantiate();
    const blend: IAutoMovieHumanSkinInstance = createHumanSkinInstance(prepared, undefined);
    for (const pose of [instance, loaded, blend])
      assert.ok(pose.patch({
        joints: [{ bone: "leftUpperArm", flexion: 70, abduction: 40, twist: 20 }],
      }).success);
    const positions: Float64Array = instance.positions();
    assert.deepEqual(loaded.positions(), positions);
    assert.notDeepEqual(blend.positions(), positions);
    blend.dispose();
    loaded.dispose();
    assert.ok(positions.every(Number.isFinite));
    // The left arm carries its hand sample at vertex 8.
    assert.ok(Math.hypot(
      positions[24]! - x,
      positions[25]! - y,
      positions[26]! + 0.5,
    ) > 1e-6);
    instance.dispose();
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Check the dense tube's geometry, physical aliases, bindings and morph deltas independently.
   * @evidence contracts/development/testing.md#behavioral-verification The real preparation runs on fixed tubes, frames and face landmarks with contact enabled.
   * @evidence contracts/development/testing.md#independent-expectations The input tubes give the rest coordinates. The central incisor and the resolved jaw pivot determine the opening radius. SHA-256 values pin the remaining outputs at the documented quantization.
   */
  test("dense tube preparation reproduces its pinned outputs", (): void => {
    // Normals and physical vertices were pinned at a784225a94,
    // before #5085 replaced its object code with typed arrays. The bone
    // indices and weights record #5090's MPFB2 head and jaw binding. Targets
    // use the lower incisors after bite clearance (#5122), including the
    // resulting jaw, speech and single-joint head contact deltas. Speech
    // also limits compression against the dental arch on this unlined tube.
    // Contact uses the same trilinear field at rest and in each pose.
    // Testing separation on the carrier axes (#5094) changed 14 head
    // targets and removed two. Sharing the affine skin evaluation then
    // changed 16 quantized leg contacts by at most 0.061 micrometres.
    // Neither change moved a target outside contact.
    // Integer values hash exactly. Round normals and deltas to 1e-9 and weights
    // to 1e-7 before hashing.
    const tube: ReturnType<typeof createHumanSkinTubeMesh> =
      createHumanSkinTubeMesh();
    const rest: number[] = Array.from(tube.positions);
    const face: ReturnType<typeof createHumanSkinTubeFace> =
      createHumanSkinTubeFace();
    const progress: string[] = [];
    const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
      tube,
      createHumanSkinTubeFrames(),
      {
        ...face,
        onContactProgress: (part: string): void => {
          progress.push(part);
        },
      },
    );
    // The incisor pair is symmetric. Its midpoint lies on the midline
    // at either central incisor's sagittal edge, in millimetres.
    const incisor: IAutoMovieHumanToothPlacement = face.mouth.teeth.find(
      (tooth: IAutoMovieHumanToothPlacement): boolean =>
        tooth.name === "lower.right.centralIncisor",
    )!;
    const pivot: IAutoMovieVector3 = prepared.restBones.find(
      (bone: IAutoMovieResolvedBone): boolean => bone.bone === "jaw",
    )!.worldPosition;
    const reach: number = Math.hypot(
      incisor.neck[0] + incisor.axis[0] * incisor.crown.height - pivot.x * 1000,
      incisor.neck[1] + incisor.axis[1] * incisor.crown.height - pivot.y * 1000,
    );
    assert.ok(Math.abs(prepared.jaw.reach - reach) < 1e-9);
    assert.deepEqual(progress.slice(0, 2), ["regions", "fields"]);
    assert.equal(progress.at(-1), "pairs");
    assert.ok(progress.includes("bake.rightLowerArm"));
    assert.equal(
      prepared.stages.filter(
        (entry: IAutoMovieHumanSkinPreparationStage): boolean =>
          entry.stage === "contact",
      ).length,
      1,
    );
    const mesh: IAutoMovieMesh = prepared.bodyMesh;
    assert.equal(mesh.positions.length, rest.length);
    for (let i: number = 0; i < rest.length; ++i)
      assert.ok(
        Math.abs(mesh.positions[i]! - rest[i]!) < 1e-12,
        `Rest coordinate ${i} changed by at least 1e-12 m`,
      );
    const rounded = (values: readonly number[], step: number): number[] =>
      values.map((value: number): number => Math.round(value / step));
    const digest = (values: readonly number[]): string =>
      createHash("sha256")
        .update(Buffer.from(Float64Array.from(values).buffer))
        .digest("hex");
    // Targets keep the vertices whose delta exceeds 1e-5 m (#5086), in either
    // the sparse or the dense form.
    const targets: number[] = [];
    for (const target of mesh.targets ?? []) {
      const delta: number[] = [];
      for (let v: number = 0; v < mesh.positions.length / 3; ++v) {
        const [x, y, z] = targetDelta(target, v);
        if (Math.hypot(x, y, z) > 1e-5) delta.push(v, x, y, z);
      }
      targets.push(...rounded(delta, 1e-9));
    }
    const physical: number[] = (mesh.physicalVertices?.vertices ?? []).map(
      (v: number | null): number => (v === null ? -1 : v),
    );
    assert.deepEqual(
      {
        vertices: mesh.positions.length / 3,
        normals: digest(rounded(mesh.normals!, 1e-9)),
        boneIndices: digest(mesh.skin!.boneIndices),
        weights: digest(rounded(mesh.skin!.weights, 1e-7)),
        physical: digest(physical),
        targets: digest(targets),
      },
      {
        vertices: 11128,
        normals:
          "08ff8bb2869d814926bff466792c0b7d4c1e0b2445565c79524c64b26ffcf9d4",
        boneIndices:
          "4e7ec87c8d12b4c1c3a99ccaeb0862ac2ee51c5b80ff9e4aa4bab05dabd4aaf5",
        weights:
          "ffd02ec35e37e9707d45518e62e4766683e59c56a33cbd2630f958e6d5679bfe",
        physical:
          "678b0d265c8a7bfdb5c30fee45e046289917306f3966c12998dd77fa12cb4632",
        targets:
          "7dd4acc975445b0e08bff524fa8b042f6cf665e3c9ce7bc81b0bb3d66685955e",
      },
    );
  });
});
