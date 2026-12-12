import assert from "node:assert/strict";
import {
  AutoMovieEngineImplicitSkinning,
  AutoMovieEngineKinematics,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import type {
  IAutoMovieGeometry,
  IAutoMovieImplicitRegion,
  IAutoMovieMesh,
  IAutoMovieModel,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieSkeleton,
} from "@automovie/interface";
import * as THREE from "three";
import { test } from "vitest";

import type { IAutoMovieRenderModelInstance } from "../../scene/IAutoMovieRenderModelInstance";
import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IAutoMovieRenderPreparedModel } from "../../scene/IAutoMovieRenderPreparedModel";
import { buildSceneModel } from "../scene-assembly/buildSceneModel";
import { prepareSceneModel } from "../scene-assembly/prepareSceneModel";
import { createMorphRegionTubeModel } from "../test/render/createMorphRegionTubeModel";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import { prepareApplyPose } from "./prepareApplyPose";

/**
 * @evidence contracts/development/common.md#meaningful-documentation An articulated tube requests strain correction without a contact pair.
 * @evidence contracts/development/testing.md#behavioral-verification Apply a deep bend and return one prepared instance to rest.
 * @evidence contracts/development/testing.md#independent-expectations The moving middle rings have mixed support. The rigid end rings cannot move under projection and rest requires no corrections.
 */
test("a template reconstructs a driven skin even without contact regions", (): void => {
  const model: IAutoMovieModel = createMorphRegionTubeModel();
  const geometry: IAutoMovieGeometry = model.parts[0]!.geometry;
  assert.equal(geometry.type, "mesh");
  geometry.mesh.skin!.strain = { maximum: 2, radii: [0.2, 0.2] };
  const prepared: IAutoMovieRenderPreparedModel = prepareSceneModel(model);
  const instance: IAutoMovieRenderModelInstance = prepared.instantiate();
  const neutral: IAutoMoviePose = { skeleton: model.skeleton!.id, root: null, joints: [] };
  const moved: number[] = [];
  function observe(_ms: number, regions: number, vertices: number): void {
    assert.equal(regions, 0);
    moved.push(vertices);
  }
  try {
    instance.applyPose({
      ...neutral,
      joints: [{ bone: "spine", flexion: 150, abduction: null, twist: null }],
    }, observe);
    instance.applyPose(neutral, observe);
    assert.equal(moved.length, 2);
    assert.ok(moved[0]! > 0 && moved[0]! <= 3 * 16);
    assert.equal(moved[1], 0);
  } finally {
    instance.dispose();
    prepared.dispose(true);
  }
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation A folded polygon skin moves only the projected pieces of the instance that bends.
 * @evidence contracts/development/testing.md#behavioral-verification The direct model and two template instances each draw a tube with two driven targets. The test follows a fold, return to rest and disposal of a sibling.
 * @evidence contracts/development/testing.md#independent-expectations A full skinning pass followed by direct field evaluation gives independent reference points for every drawn vertex, including duplicates at seams. The one-micrometre bound covers the float32 geometry buffers.
 */
test("a folded polygon skin projects its driven rings independently and clears on return", (): void => {
  const model: IAutoMovieModel = createMorphRegionTubeModel();
  const geometry: IAutoMovieGeometry = model.parts[0]!.geometry;
  assert.equal(geometry.type, "mesh");
  const mesh: IAutoMovieMesh = geometry.mesh;
  const skeleton: IAutoMovieSkeleton = model.skeleton!;
  const vertexRegions: number[] = Array.from(
    { length: mesh.positions.length / 3 },
    (_: unknown, i: number): number => (i < 16 * 8 ? 0 : i >= 16 * 9 ? 1 : -1),
  );
  const regions: IAutoMovieImplicitRegion[] = [0, 1].map(
    (r: number): IAutoMovieImplicitRegion => {
      const members: number[] = vertexRegions.flatMap(
        (v: number, i: number): number[] => (v === r ? [i] : []),
      );
      const field: IAutoMovieImplicitRegion | null =
        AutoMovieEngineImplicitSkinning.fitRegion(
          mesh.positions,
          mesh.normals!,
          members,
          [0, r, 0, 0, r + 1, 0],
          [r === 1, r === 0],
          40,
        );
      assert.ok(field);
      return field;
    },
  );
  mesh.contact = {
    regions,
    vertexRegions,
    carriers: ["hips", "spine"],
    pairs: [[0, 1]],
    clearance: 0.00025,
  };
  const neutral: IAutoMoviePose = {
    skeleton: skeleton.id,
    root: null,
    joints: [],
  };
  const bent: IAutoMoviePose = {
    ...neutral,
    joints: [{ bone: "spine", flexion: 150, abduction: null, twist: null }],
  };
  const resolve: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolvePose
  > = AutoMovieEngineKinematics.prepareResolvePose(skeleton);
  const rest: IAutoMovieResolvedBone[] = resolve(neutral);
  const posed: IAutoMovieResolvedBone[] = resolve(bent);
  const weights: (number | undefined)[] =
    AutoMovieEngineSkinning.prepareMorphTargetWeights(mesh.targets!)(bent);
  const expected: Float64Array = AutoMovieEngineSkinning.prepareSkinMeshInto(
    mesh,
    rest,
  )(posed, new Float64Array(mesh.positions.length), weights);
  const projection: AutoMovieEngineImplicitSkinning.IProjection =
    AutoMovieEngineImplicitSkinning.prepareContact({
      ...mesh.contact,
      carriers: [0, 1],
      restBones: rest,
      restPositions: mesh.positions,
    })(posed, expected);
  assert.ok(projection.vertices.length > 0);
  projection.vertices.forEach((v: number, i: number): void => {
    for (let k: number = 0; k < 3; ++k)
      expected[3 * v + k] =
        expected[3 * v + k]! + projection.shifts[3 * i + k]!;
  });
  function compare(
    built: IAutoMovieRenderModelObject,
    positions: ArrayLike<number>,
  ): void {
    built.object.updateMatrixWorld(true);
    const point: THREE.Vector3 = new THREE.Vector3();
    const seen: Set<number> = new Set();
    built.object.traverse((piece: THREE.Object3D): void => {
      if (!isAutoMovieSkinnedMesh(piece)) return;
      const map: Int32Array = piece.geometry.userData.automovieSourceVertices;
      map.forEach((v: number, local: number): void => {
        seen.add(v);
        piece.getVertexPosition(local, point);
        assert.ok(
          point.distanceTo(new THREE.Vector3().fromArray(positions, 3 * v)) <=
            1e-6,
          `vertex ${v}`,
        );
      });
    });
    assert.equal(seen.size, positions.length / 3);
  }
  const prepared: IAutoMovieRenderPreparedModel = prepareSceneModel(model);
  const first: IAutoMovieRenderModelInstance = prepared.instantiate();
  const other: IAutoMovieRenderModelInstance = prepared.instantiate();
  const direct: IAutoMovieRenderModelObject = buildSceneModel(model);
  const apply: ReturnType<typeof prepareApplyPose> = prepareApplyPose(
    direct,
    skeleton,
  );
  try {
    let updates: number = 0;
    first.applyPose(
      bent,
      (_elapsed: number, regions: number, moved: number): void => {
        ++updates;
        assert.equal(regions, 2);
        assert.equal(moved, projection.vertices.length);
      },
    );
    assert.equal(updates, 1);
    compare(first.model, expected);
    compare(other.model, mesh.positions);
    apply(bent);
    compare(direct, expected);
    other.applyPose(bent);
    first.applyPose(neutral);
    compare(first.model, mesh.positions);
    first.dispose();
    compare(other.model, expected);
    apply(neutral);
    compare(direct, mesh.positions);
  } finally {
    prepared.dispose(true);
    direct.object.traverse((piece: THREE.Object3D): void => {
      if (!isAutoMovieSkinnedMesh(piece)) return;
      piece.geometry.dispose();
      piece.skeleton.dispose();
      for (const material of Array.isArray(piece.material)
        ? piece.material
        : [piece.material])
        material.dispose();
      piece.customDepthMaterial?.dispose();
      piece.customDistanceMaterial?.dispose();
    });
  }
});
