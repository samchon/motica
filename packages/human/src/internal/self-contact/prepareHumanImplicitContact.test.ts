import assert from "node:assert/strict";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineImplicitSkinning,
  AutoMovieEngineKinematics,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import type {
  IAutoMovieImplicitRegion,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMesh,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
} from "@automovie/interface";
import { test } from "vitest";

import { prepareHumanSkin } from "../skin-rig/prepareHumanSkin";
import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../test/skin-rig/createHumanSkinTubeFrames";
import { createHumanSkinTubeMesh } from "../test/skin-rig/createHumanSkinTubeMesh";
import { prepareHumanImplicitContact } from "./prepareHumanImplicitContact";

/**
 * @evidence contracts/development/common.md#meaningful-documentation The elbow folds a two-bone polygon arm through 41 angles, including neutral and maximum flexion.
 * @evidence contracts/development/testing.md#behavioral-verification A mesh of two tubes passes through Human preparation. Skinning consumes the resulting driven targets.
 * @evidence contracts/development/testing.md#independent-expectations Direct field projection after ordinary skinning supplies the reference, independent of the in-between curves. The error budget is half the clearance on each side of the crease.
 */
test("baked elbow flexion matches the crease and preserves the neutral arm", (): void => {
  const length: number = 0.05;
  const radius: number = 0.006;
  const limit: number = 110;
  const rest: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
  const skeleton: IAutoMovieSkeleton = {
    id: "arm",
    bones: [
      { bone: "leftUpperArm", parent: null, rest, constraint: null },
      {
        bone: "leftLowerArm",
        parent: "leftUpperArm",
        rest: { ...rest, translation: { x: 0, y: length, z: 0 } },
        axes: {
          flexion: { x: 1, y: 0, z: 0 },
          abduction: { x: 0, y: 1, z: 0 },
          twist: { x: 0, y: 0, z: 1 },
        },
        constraint: {
          flexion: { min: 0, max: limit },
          abduction: null,
          twist: null,
        },
      },
    ],
  };
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const boneIndices: number[] = [];
  const weights: number[] = [];
  const vertexRegions: number[] = [];
  const sides: number = 12;
  const rings: number = 8;
  for (const r of [0, 1])
    for (let j: number = 0; j < rings; ++j)
      for (let k: number = 0; k < sides; ++k) {
        const angle: number = (2 * Math.PI * k) / sides;
        const y: number =
          ((1 - r) * length * j) / rings + r * length * (1 + (j + 1) / rings);
        positions.push(radius * Math.cos(angle), y, radius * Math.sin(angle));
        normals.push(Math.cos(angle), 0, Math.sin(angle));
        boneIndices.push(r, 0, 0, 0);
        weights.push(1, 0, 0, 0);
        vertexRegions.push(r);
        if (j + 1 === rings) continue;
        const a: number = (r * rings + j) * sides + k;
        const b: number = (r * rings + j) * sides + ((k + 1) % sides);
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
  const mesh: IAutoMovieMesh = {
    positions,
    normals,
    indices,
    uvs: null,
    skin: {
      joints: ["leftUpperArm", "leftLowerArm"],
      boneIndices,
      weights,
      method: "dual-quaternion",
    },
  };
  const resolve: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolvePose
  > = AutoMovieEngineKinematics.prepareResolvePose(skeleton);
  const restBones: IAutoMovieResolvedBone[] = resolve({
    skeleton: skeleton.id,
    root: null,
    joints: [],
  });
  const { targets, contact } = prepareHumanImplicitContact({
    mesh,
    skeleton,
    restBones,
    jointAxes: {},
    restFrames: {},
    coordinates: new Float64Array(positions.length),
    owners: ["arm"],
    lining: new Set(),
  });
  assert.equal(contact, null);
  assert.ok(targets.length > 0);
  // The tubes each cover less than 24 sampling cells.
  const regions: IAutoMovieImplicitRegion[] = [0, 1].map(
    (r: number): IAutoMovieImplicitRegion => {
      const field: IAutoMovieImplicitRegion | null =
        AutoMovieEngineImplicitSkinning.fitRegion(
          positions,
          normals,
          Array.from(
            { length: rings * sides },
            (_: unknown, i: number): number => r * rings * sides + i,
          ),
          [0, r * length, 0, 0, (r + 1) * length, 0],
          [r === 1, r === 0],
          24,
        );
      assert.ok(field);
      return field;
    },
  );
  const project: AutoMovieEngineImplicitSkinning.IProjectContact =
    AutoMovieEngineImplicitSkinning.prepareContact({
      regions,
      carriers: [0, 1],
      restBones,
      restPositions: positions,
      vertexRegions,
      pairs: [[1, 0]],
      clearance: AutoMovieEngineFilmTolerance.REFINEMENT / 2,
    });
  const read: ReturnType<
    typeof AutoMovieEngineSkinning.prepareMorphTargetWeights
  > = AutoMovieEngineSkinning.prepareMorphTargetWeights(targets);
  const raw: ReturnType<typeof AutoMovieEngineSkinning.prepareSkinMeshInto> =
    AutoMovieEngineSkinning.prepareSkinMeshInto(mesh, restBones);
  const baked: ReturnType<typeof AutoMovieEngineSkinning.prepareSkinMeshInto> =
    AutoMovieEngineSkinning.prepareSkinMeshInto(
      { ...mesh, targets },
      restBones,
    );
  for (let i: number = 0; i <= 40; ++i) {
    const flexion: number = (limit * i) / 40;
    const pose: IAutoMoviePose = {
      skeleton: skeleton.id,
      root: null,
      joints: [{ bone: "leftLowerArm", flexion, abduction: null, twist: null }],
    };
    const posed: IAutoMovieResolvedBone[] = resolve(pose);
    const expected: Float64Array = raw(
      posed,
      new Float64Array(positions.length),
    );
    const actual: Float64Array = baked(
      posed,
      new Float64Array(positions.length),
      read(pose),
    );
    const { vertices, shifts } = project(posed, expected);
    vertices.forEach((v: number, k: number): void => {
      for (let a: number = 0; a < 3; ++a)
        expected[3 * v + a] = expected[3 * v + a]! + shifts[3 * k + a]!;
    });
    if (i === 0)
      // Identity rotations and translations leave only double rounding at the
      // scale of this 10 cm arm. Allow eight unit-scale rounding errors.
      actual.forEach((value: number, axis: number): void => {
        assert.ok(Math.abs(value - positions[axis]!) <= 8 * Number.EPSILON);
      });
    for (let v: number = 0; v < actual.length; v += 3) {
      const error: number = Math.hypot(
        actual[v]! - expected[v]!,
        actual[v + 1]! - expected[v + 1]!,
        actual[v + 2]! - expected[v + 2]!,
      );
      assert.ok(
        error <= AutoMovieEngineFilmTolerance.REFINEMENT / 4,
        `vertex ${v / 3} at ${flexion} degrees: ${error} m`,
      );
    }
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation Every stored polygon-body corrective has a significant displacement.
 * @evidence contracts/development/testing.md#behavioral-verification A dense synthetic whole body exercises multiple carriers, both sides and nontrivial bind frames.
 * @evidence contracts/development/testing.md#independent-expectations MPFB2’s significant shift minimum of 0.0001 decimetres gives a ten-micrometre storage threshold in the skin’s metre frame.
 */
test("baked contact excludes sub-threshold rest offsets from sparse supports", (): void => {
  const prepared: IAutoMovieHumanPreparedSkin = prepareHumanSkin(
    createHumanSkinTubeMesh(),
    createHumanSkinTubeFrames(),
    createHumanSkinTubeFace(),
  );
  const contacts: IAutoMovieMeshMorphTarget[] = (
    prepared.bodyMesh.targets ?? []
  ).filter((target: IAutoMovieMeshMorphTarget): boolean =>
    target.name.startsWith("contact."),
  );
  assert.ok(contacts.length > 0);
  for (const target of contacts) {
    assert.ok(target.indices !== null && target.indices !== undefined);
    const p: number[] = target.positions;
    for (let k: number = 0; k < p.length; k += 3) {
      const shift: number = Math.hypot(p[k]!, p[k + 1]!, p[k + 2]!);
      assert.ok(
        shift > 1e-5,
        `${target.name} at ${target.indices[k / 3]} stores ${shift} m`,
      );
    }
  }
});
