import type { IAutoMovieGeometry, IAutoMovieMesh, IAutoMovieModel, IAutoMoviePose } from "@automovie/interface";
import assert from "node:assert/strict";
import * as THREE from "three";
import { test } from "vitest";

import type { IAutoMovieRenderModelInstance } from "../../scene/IAutoMovieRenderModelInstance";
import type { IAutoMovieRenderPreparedModel } from "../../scene/IAutoMovieRenderPreparedModel";
import { prepareSceneModel } from "../scene-assembly/prepareSceneModel";
import { createSkinnedTubeModel } from "../test/render/createSkinnedTubeModel";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";

for (const method of ["linear", "dual-quaternion"] as const)
  for (const scaled of [false, true])
    /**
     * @evidence contracts/development/common.md#meaningful-documentation A bend with or without a scaled helper changes the tangent plane of the tube's three mixed rings and both adjacent rigid rings. A position-only correction leaves highlights on the old surface.
     * @evidence contracts/development/testing.md#behavioral-verification Reassemble the bent tube across render pieces. Compare each projected normal with the drawn surface, check a sibling and return to rest.
     * @evidence contracts/development/testing.md#independent-expectations Three computes area-weighted vertex normals on the original connectivity from independently skinned float positions. The tolerance allows float32 subtraction on a tube with 78 mm edges.
     */
    test(`the projected tube's normals follow its surface under ${method} with helper scale ${scaled}`, (): void => {
      const model: IAutoMovieModel = createSkinnedTubeModel(method);
      const geometry: IAutoMovieGeometry = model.parts[0]!.geometry;
      assert.equal(geometry.type, "mesh");
      const source: IAutoMovieMesh = geometry.mesh;
      source.skin!.strain = { maximum: 2, radii: [0.2, 0.2] };
      if (scaled) {
        model.skeleton!.helpers = [{
          bone: "leftLatissimus",
          parent: "spine",
          rest: model.skeleton!.bones[0]!.rest,
          constraint: { flexion: null, abduction: null, twist: null },
        }];
        source.skin!.joints[1] = "leftLatissimus";
      }
      const prepared: IAutoMovieRenderPreparedModel = prepareSceneModel(model);
      const instance: IAutoMovieRenderModelInstance = prepared.instantiate();
      const other: IAutoMovieRenderModelInstance = prepared.instantiate();
      const neutral: IAutoMoviePose = { skeleton: model.skeleton!.id, root: null, joints: [] };
      const positions: Float32Array = new Float32Array(source.positions.length);
      const normals: Float32Array = new Float32Array(source.positions.length);
      const full: THREE.BufferGeometry = new THREE.BufferGeometry();
      full.setIndex(Array.from(source.indices!));
      full.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      try {
        instance.applyPose({
          ...neutral,
          helpers: scaled ? [{
            bone: "leftLatissimus",
            flexion: null,
            abduction: null,
            twist: null,
            scale: { x: 1.25, y: 1, z: 0.75 },
          }] : undefined,
          joints: [{ bone: "spine", flexion: 65, abduction: null, twist: null }],
        });
        collect(instance);
        full.computeVertexNormals();
        const expected: THREE.BufferAttribute | THREE.InterleavedBufferAttribute =
          full.getAttribute("normal");
        for (let i: number = 6 * 16; i < 11 * 16; ++i) {
          const drawn: THREE.Vector3 = new THREE.Vector3().fromArray(normals, 3 * i);
          const normal: THREE.Vector3 = new THREE.Vector3().fromBufferAttribute(expected, i);
          const error: number = drawn.distanceTo(normal);
          assert.ok(error < 1e-5, `vertex ${i} error ${error}`);
        }
        collect(other, true);
        assert.deepEqual(normals, Float32Array.from(source.normals!));
        instance.applyPose(neutral);
        collect(instance, true);
        assert.deepEqual(normals, Float32Array.from(source.normals!));
      } finally {
        full.dispose();
        other.dispose();
        instance.dispose();
        prepared.dispose(true);
      }

      function collect(target: IAutoMovieRenderModelInstance, rest: boolean = false): void {
        target.model.object.updateMatrixWorld(true);
        target.model.object.traverse((piece: THREE.Object3D): void => {
          if (!isAutoMovieSkinnedMesh(piece)) return;
          const map: Int32Array | undefined = piece.geometry.userData.automovieSourceVertices;
          const normal: THREE.BufferAttribute | THREE.InterleavedBufferAttribute =
            piece.geometry.getAttribute("normal");
          const p: THREE.Vector3 = new THREE.Vector3();
          const n: THREE.Vector4 = new THREE.Vector4();
          for (let k: number = 0; k < normal.count; ++k) {
            const v: number = map?.[k] ?? k;
            if (rest) {
              p.fromBufferAttribute(normal, k).toArray(normals, 3 * v);
              continue;
            }
            piece.getVertexPosition(k, p).toArray(positions, 3 * v);
            n.set(normal.getX(k), normal.getY(k), normal.getZ(k), 0);
            piece.applyBoneTransform(k, n);
            p.set(n.x, n.y, n.z).normalize().toArray(normals, 3 * v);
          }
        });
      }
    });
