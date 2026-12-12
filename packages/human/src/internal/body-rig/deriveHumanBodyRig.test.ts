import { AutoMovieEngineKinematics, AutoMovieEngineSkinning } from "@automovie/engine";
import type {
  AutoMovieSkinJoint,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieMeshSkin,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { test } from "vitest";

import type { IHumanDerivedSkinRig } from "../skin-rig/IHumanDerivedSkinRig";
import { deriveHumanJawRig } from "../skin-rig/deriveHumanJawRig";
import { deriveHumanSkinSkeleton } from "../skin-rig/deriveHumanSkinSkeleton";
import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../test/skin-rig/createHumanSkinTubeFrames";
import type { IHumanBodyHelperLaw } from "./IHumanBodyHelperLaw";
import type { IHumanBodyRig } from "./IHumanBodyRig";
import type { IHumanBodySegment } from "./IHumanBodySegment";
import { deriveHumanBodyRig } from "./deriveHumanBodyRig";
import { deriveHumanBodyStrain } from "./deriveHumanBodyStrain";
import { isInsideHumanSkin } from "./isInsideHumanSkin";
import { shareHumanBodySkinWeights } from "./shareHumanBodySkinWeights";

const INDICES: number[] = [
  0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4,
  2, 3, 7, 2, 7, 6, 1, 2, 6, 1, 6, 5, 3, 0, 4, 3, 4, 7,
];

function box(x: number, y: number, z: number): number[] {
  return [-x, -y, -z, x, -y, -z, x, y, -z, -x, y, -z, -x, -y, z, x, -y, z, x, y, z, -x, y, z];
}

interface IBody {
  rig: IHumanDerivedSkinRig;
  body: IHumanBodyRig;
}

function build(scale: number, width: number = 0.5, law?: IHumanBodyHelperLaw): IBody {
  // Scale the prepared skeleton itself. Reconstructing one from scaled input
  // frames would keep the skeleton's fixed 15 mm clavicle rise at both sizes.
  const frames: Map<string, IAutoMovieHumanSegmentFrame> = createHumanSkinTubeFrames();
  const rig: IHumanDerivedSkinRig = deriveHumanSkinSkeleton(
    frames,
    deriveHumanJawRig(frames.get("eye")!.origin, createHumanSkinTubeFace().mouth),
  );
  for (const bone of rig.skeleton.bones)
    for (const axis of ["x", "y", "z"] as const)
      bone.rest.translation[axis] *= scale;
  const restBones: IAutoMovieResolvedBone[] = AutoMovieEngineKinematics.prepareResolvePose(
    rig.skeleton, rig.jointAxes, rig.restFrames,
  )({ skeleton: rig.skeleton.id, root: null, joints: [] });
  return {
    rig,
    body: deriveHumanBodyRig({
      bones: rig.skeleton.bones,
      restBones,
      restFrames: rig.restFrames,
      jointAxes: rig.jointAxes,
      positions: box(width * scale, 2 * scale, scale),
      indices: INDICES,
      ...(law === undefined ? {} : { helpers: [law], drivers: [], weights: [] }),
    }),
  };
}

/**
 * @evidence contracts/development/common.md#meaningful-documentation Two rings share one arm family through different helpers.
 * @evidence contracts/development/testing.md#behavioral-verification Measure the palette on two geometrically similar limbs.
 * @evidence contracts/development/testing.md#independent-expectations A planar mode one diameter long has unit screening and unit gradient penalties at the cutoff. Head influences remain anchored.
 */
test("uses one measured cross section for a family's helpers", (): void => {
  for (const scale of [1, 2]) {
    const { rig, body }: IBody = build(scale);
    const { origin, along, anterior, outward }: IHumanBodySegment =
      body.segments.left.upperArm;
    const radius: number = 0.05 * scale;
    const positions: number[] = [];
    for (const station of [0, scale])
      for (const direction of [anterior, outward])
        for (let d: number = 0; d < 3; ++d)
          positions.push(origin[d]! + station * along[d]! + radius * direction[d]!);
    const { maximum, radii }: IAutoMovieMeshSkin.IStrain = deriveHumanBodyStrain(rig, body, {
      joints: ["leftUpperArm", "leftUpperArmBack", "head"],
      boneIndices: [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0],
      weights: [0.5, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0.5, 0.5, 0, 0],
    }, positions, [0, 1, 2, 2, 1, 3]);
    assert.equal(maximum, 2);
    assert.equal(radii[2], 0);
    assert.equal(radii[0], radii[1]);
    const waveNumber: number = (2 * Math.PI) / (2 * radius);
    const gain: number = 1 / (1 + (waveNumber * radii[0]!) ** 2);
    assert.ok(Math.abs(gain - 0.5) < 1e-12, `diameter gain ${gain}`);
  }
});

test("a skin ray through a shared edge or corner crosses the box once", (): void => {
  const positions: number[] = box(1, 2, 2);
  assert.equal(isInsideHumanSkin(positions, INDICES, [0, 0, 0]), true);
  assert.equal(isInsideHumanSkin(positions, INDICES, [0, 1, 1]), true);
  assert.equal(isInsideHumanSkin(positions, INDICES, [-3, -3, -3]), false);
});

test("the arm station follows bone length and the radial offset follows skin depth", (): void => {
  const law: IHumanBodyHelperLaw = {
    name: "UpperArmFront", metahuman: "synthetic", segment: "upperArm",
    parent: "bone", station: 0.5, angle: 0, depth: 0.5,
    axes: [1, 0, 0, 0, 1, 0], twistSwing: null,
  };
  for (const width of [0.25, 0.5]) {
    const { body } = build(1, width, law);
    for (const helper of body.helpers) {
      const offset: IAutoMovieVector3 = helper.rest.translation;
      // From (0,1.34,±0.15) to (0,1.10,±0.29), in an identity rest frame.
      assert.ok(Math.abs(offset.x - width / 2) < 1e-12);
      assert.ok(Math.abs(offset.y + 0.12) < 1e-12);
      assert.ok(Math.abs(offset.z - (helper.bone === "leftUpperArmFront" ? -0.07 : 0.07)) < 1e-12);
    }
  }
});

test("every helper scales with the body while the twist fractions stay fixed", (): void => {
  const base: IHumanBodyRig = build(1).body;
  const larger: IHumanBodyRig = build(2).body;
  assert.equal(base.helpers.length, 86);
  for (const [i, helper] of base.helpers.entries()) {
    const other: IAutoMovieHelperBone = larger.helpers[i]!;
    assert.equal(helper.bone, other.bone);
    for (const axis of ["x", "y", "z"] as const)
      assert.ok(Math.abs(2 * helper.rest.translation[axis] - other.rest.translation[axis]) < 1e-12);
    for (const axis of ["x", "y", "z", "w"] as const)
      assert.ok(Math.abs(other.rest.rotation[axis] - helper.rest.rotation[axis]) < 1e-12);
    assert.equal(other.twistSwing?.source, helper.twistSwing?.source);
    for (const part of ["twist", "swing"] as const)
      assert.ok(Math.abs((other.twistSwing?.[part] ?? 0) - (helper.twistSwing?.[part] ?? 0)) < 1e-12);
  }
  for (const side of ["left", "right"] as const) {
    const arm: IAutoMovieHelperBone[] = base.helpers.filter(
      (helper: IAutoMovieHelperBone): boolean =>
        helper.bone === `${side}UpperArmTwist1` || helper.bone === `${side}UpperArmTwist2`,
    );
    assert.equal(arm.length, 2);
    assert.ok(Math.abs(arm[0]!.twistSwing!.twist + 0.8) < 1e-12);
    assert.ok(Math.abs(arm[1]!.twistSwing!.twist + 0.2) < 1e-12);
  }
});

/** The proximal and distal upper-arm helpers retain all swing and 20% and 80% of axial rotation. */
test("upper-arm helpers cancel only their share of twist under a simultaneous swing", (): void => {
  const { body, rig } = build(1);
  const neutral: IAutoMoviePose = { skeleton: rig.skeleton.id, root: null, joints: [] };
  const rest: IAutoMovieResolvedBone[] =
    AutoMovieEngineKinematics.prepareResolvePose(rig.skeleton)(neutral);
  const read: ReturnType<typeof AutoMovieEngineSkinning.prepareHelperLocals> =
    AutoMovieEngineSkinning.prepareHelperLocals(body.helpers, rest);
  function rotation(q: IAutoMovieQuaternion): Quaternion {
    return new Quaternion(q.x, q.y, q.z, q.w);
  }
  const axis: Vector3 = new Vector3(0, 1, 0);
  const swing: Quaternion = new Quaternion().setFromAxisAngle(new Vector3(3, 0, 4).normalize(), 0.73);
  for (const angle of [-1.1, 0.83]) {
    const posed: IAutoMovieResolvedBone[] = structuredClone(rest);
    const arm: IAutoMovieResolvedBone = posed.find(
      (bone: IAutoMovieResolvedBone): boolean => bone.bone === "rightUpperArm",
    )!;
    const turn: Quaternion = swing.clone().multiply(new Quaternion().setFromAxisAngle(axis, angle));
    const local: Quaternion = rotation(arm.localRotation).multiply(turn);
    arm.localRotation = { x: local.x, y: local.y, z: local.z, w: local.w };
    const frames: readonly IAutoMovieTransform[] = read(neutral, posed);
    for (const part of [1, 2]) {
      const index: number = body.helpers.findIndex(
        (helper: IAutoMovieHelperBone): boolean => helper.bone === `rightUpperArmTwist${part}`,
      );
      const actual: Quaternion = turn.clone().multiply(rotation(frames[index]!.rotation));
      const expected: Quaternion = swing.clone()
        .multiply(new Quaternion().setFromAxisAngle(axis, angle * (part === 1 ? 0.2 : 0.8)))
        .multiply(rotation(body.helpers[index]!.rest.rotation));
      assert.ok(1 - Math.abs(expected.dot(actual)) < 1e-12);
    }
  }
});

test("each body solver reproduces all its example turns, slides and scales after other poses", (): void => {
  const { body, rig } = build(1);
  assert.equal(body.drivers.length, 14);
  for (const driver of body.drivers) {
    const follow: (pose: IAutoMoviePose) => IAutoMoviePose = AutoMovieEngineKinematics.prepareResolveHelperFollow(
      { bones: rig.skeleton.bones, helpers: body.helpers, drivers: [driver] },
      rig.jointAxes, rig.restFrames,
    );
    const neutral: IAutoMoviePose = { skeleton: rig.skeleton.id, root: null, joints: [] };
    for (const example of driver.poses) {
      const actual: IAutoMovieHelperPose[] = follow({
        ...neutral, joints: [{ bone: driver.source, flexion: example.flexion, abduction: example.abduction, twist: example.twist }],
      }).helpers ?? [];
      assert.equal(actual.length, example.helpers.length, example.name);
      for (const expected of example.helpers) {
        const pose: IAutoMovieHelperPose = actual.find((p: IAutoMovieHelperPose): boolean => p.bone === expected.bone)!;
        for (const axis of ["flexion", "abduction", "twist"] as const)
          assert.ok(Math.abs((pose[axis] ?? 0) - (expected[axis] ?? 0)) < 1e-8, example.name);
        for (const axis of ["x", "y", "z"] as const) {
          assert.ok(Math.abs((pose.translation?.[axis] ?? 0) - (expected.translation?.[axis] ?? 0)) < 1e-10, example.name);
          assert.ok(Math.abs((pose.scale?.[axis] ?? 1) - (expected.scale?.[axis] ?? 1)) < 1e-10, example.name);
        }
      }
    }
    assert.deepEqual(follow(neutral), neutral);
  }
});

test("combined driver output at a bent joint is independent of the preceding pose", (): void => {
  const { body, rig } = build(1);
  const follow: (pose: IAutoMoviePose) => IAutoMoviePose =
    AutoMovieEngineKinematics.prepareResolveHelperFollow(
      { bones: rig.skeleton.bones, helpers: body.helpers, drivers: body.drivers },
      rig.jointAxes,
      rig.restFrames,
    );
  const pose: IAutoMoviePose = {
    skeleton: rig.skeleton.id,
    root: null,
    joints: [
      { bone: "rightUpperArm", flexion: 40, abduction: 60, twist: 20 },
      { bone: "rightLowerArm", flexion: 55, abduction: 0, twist: 20 },
      { bone: "leftUpperLeg", flexion: 80, abduction: 15, twist: 0 },
    ],
  };
  const expected: IAutoMoviePose = structuredClone(follow(pose));
  assert.ok(expected.helpers?.length);
  for (const driver of body.drivers) {
    for (const example of driver.poses) {
      follow({
        ...pose,
        joints: [{
          bone: driver.source,
          flexion: example.flexion,
          abduction: example.abduction,
          twist: example.twist,
        }],
      });
      assert.deepEqual(follow(pose), expected);
    }
  }
});

test("two exponential examples interpolate continuously and monotonically along their swing arc", (): void => {
  const { body, rig } = build(1);
  const follow: (pose: IAutoMoviePose) => IAutoMoviePose =
    AutoMovieEngineKinematics.prepareResolveHelperFollow({
      bones: rig.skeleton.bones,
      helpers: body.helpers,
      drivers: [{
        name: "bend",
        source: "rightLowerLeg",
        distance: "swing",
        kernel: "exponential",
        radius: 60,
        normalize: true,
        threshold: 0,
        poses: [
          { name: "rest", flexion: 0, abduction: 0, twist: 0, helpers: [] },
          {
            name: "bent",
            flexion: 60,
            abduction: 0,
            twist: 0,
            helpers: [{
              bone: "rightLowerLegKnee",
              flexion: 1,
              abduction: null,
              twist: null,
            }],
          },
        ],
      }],
    }, rig.jointAxes);
  let previous: number = 0;
  for (let i: number = 0; i <= 60; ++i) {
    const sample: IAutoMoviePose = follow({
      skeleton: rig.skeleton.id,
      root: null,
      joints: [{ bone: "rightLowerLeg", flexion: i, abduction: 0, twist: 0 }],
    });
    // On this arc, solving the two-by-two exponential system gives
    // normalized weights proportional to sinh(distance from the other end).
    const ratio: number = i / 60;
    const expected: number =
      Math.sinh(ratio) / (Math.sinh(ratio) + Math.sinh(1 - ratio));
    const actual: number = sample.helpers?.[0]?.flexion ?? 0;
    assert.ok(actual >= previous && actual <= 1);
    assert.ok(Math.abs(actual - expected) < 1e-9);
    previous = actual;
  }
});

test("a roll helper rejoins the arm before truncation and all seam copies use the same partition", (): void => {
  const { body } = build(1);
  const palette: AutoMovieSkinJoint[] = ["hips", "leftUpperArm", "leftUpperArmTwist", ...body.helpers.map((h: IAutoMovieHelperBone): AutoMovieSkinJoint => h.bone)];
  const weights: number[] = [0.25, 0.75, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  const boneIndices: number[] = [1, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
  shareHumanBodySkinWeights({
    positions: [0.04, 1.22, -0.22, 0.04, 1.22, -0.22, 0.04, 1.22, -0.22],
    coincident: Int32Array.of(0, 0, 2), palette, paletteIndex: new Map(palette.map((joint: AutoMovieSkinJoint, i: number): [AutoMovieSkinJoint, number] => [joint, i])),
    weights, boneIndices, share: body.share,
  });
  assert.equal(boneIndices.includes(2), false);
  assert.ok(weights[0]! > 0 && weights[0]! < 1);
  assert.ok(Math.abs(weights.slice(0, 4).reduce((sum: number, w: number): number => sum + w, 0)-1) < 1e-12);
  for (const offset of [4, 8]) {
    assert.deepEqual(weights.slice(offset, offset + 4), weights.slice(0, 4));
    assert.deepEqual(boneIndices.slice(offset, offset + 4), boneIndices.slice(0, 4));
  }
});

test("a symmetric helper pair tied across the fourth slot leaves the midline symmetric", (): void => {
  const palette: AutoMovieSkinJoint[] = ["hips", "spine", "chest", "leftPectoral", "rightPectoral"];
  const weights: number[] = [1, 0, 0, 0];
  const boneIndices: number[] = [0, 0, 0, 0];
  shareHumanBodySkinWeights({
    positions: [0, 1.3, 0], coincident: Int32Array.of(0), palette, paletteIndex: new Map(palette.map((joint: AutoMovieSkinJoint, i: number): [AutoMovieSkinJoint, number] => [joint, i])),
    weights, boneIndices,
    share(_point: readonly [number, number, number], map: Map<AutoMovieSkinJoint, number>): void {
      map.set("hips", 0.4); map.set("spine", 0.25); map.set("chest", 0.15);
      map.set("leftPectoral", 0.1); map.set("rightPectoral", 0.1);
    },
  });
  assert.ok(boneIndices.every((index: number): boolean => index < 3));
});
