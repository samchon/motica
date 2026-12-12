import type {
  IAutoMovieMesh,
  IAutoMovieModel,
  IAutoMoviePose,
  IAutoMovieTransform,
} from "@automovie/interface";
import {
  AutoMovieRenderPreparedModel,
  AutoMovieRenderSkinReadback,
  type IAutoMovieRenderModelInstance,
  type IAutoMovieRenderPreparedModel,
  type IAutoMovieRenderSkinReadback,
} from "@automovie/render";
import * as THREE from "three";

/**
 * Compare GPU and scene queries on a translated and rotated patch and a
 * shoulder-height strip. The scale acts around a rotated pivot after a live
 * relative morph. A near half turn makes errors in pivot cancellation visible.
 */
export function checkSkinReadback(): number[] {
  const renderer: THREE.WebGLRenderer = new THREE.WebGLRenderer();
  const target: THREE.WebGLRenderTarget = new THREE.WebGLRenderTarget(4, 4);
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x698532, 0.35);
  const errors: number[] = [];
  const rest: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
  try {
    for (const method of ["linear", "dual-quaternion"] as const) {
      const mesh: IAutoMovieMesh = {
        positions: [0.5, 2, 0, 0.25, 1.75, 0.25, 0.5, 1.75, 0.25],
        indices: [0, 1, 2],
        normals: null,
        uvs: null,
        targets: [{
          name: "raise",
          positions: [0, 0.25, 0, 0, 0, 0, 0, 0, 0],
          normals: null,
        }],
        skin: {
          method,
          joints: ["hips", "leftUpperArmBack"],
          boneIndices: [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
          weights: [1, 0, 0, 0, 1, 0, 0, 0, 0.25, 0.75, 0, 0],
        },
      };
      // Sweep the second influence across both choices of DQ pivot. Each
      // section is a triangle so every sample reaches the indexed draw.
      for (let section: number = 0; section <= 100; ++section) {
        const weight: number = section / 100;
        for (let corner: number = 0; corner < 3; ++corner) {
          mesh.indices!.push(mesh.positions.length / 3);
          mesh.positions.push(0.125 + weight / 4, 1.75 + (corner === 0 ? 0.125 : 0), corner / 16);
          // A live target on every triangle keeps the patch in a single
          // morph region and preserves the analytic first vertex.
          mesh.targets![0]!.positions.push(0, 1 / 32, 0);
          mesh.skin!.boneIndices.push(1, 0, 0, 0);
          mesh.skin!.weights.push(1 - weight, weight, 0, 0);
        }
      }
      const model: IAutoMovieModel = {
        id: "patch",
        name: null,
        origin: "generated",
        asset: null,
        materials: [],
        body: null,
        parts: [{
          id: "skin",
          name: null,
          geometry: { type: "mesh", mesh },
          attachedBone: null,
          material: null,
          transform: null,
        }],
        skeleton: {
          id: "rig",
          bones: [{ bone: "hips", parent: null, rest, constraint: null }],
          helpers: [{
            bone: "leftUpperArmBack",
            parent: "hips",
            rest: {
              ...rest,
              translation: { x: 0.25, y: 1.75, z: 0 },
              rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
            },
            constraint: { flexion: null, abduction: null, twist: null },
          }],
        },
      };
      const prepared: IAutoMovieRenderPreparedModel = AutoMovieRenderPreparedModel.prepare(model);
      const instance: IAutoMovieRenderModelInstance = prepared.instantiate();
      const reader: IAutoMovieRenderSkinReadback = AutoMovieRenderSkinReadback.prepare(instance.model);
      try {
        const neutral: IAutoMoviePose = { skeleton: "rig", root: null, joints: [] };
        const scaled: IAutoMoviePose = {
          ...neutral,
          root: {
            translation: { x: 1, y: 2, z: -1 },
            rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
            scale: rest.scale,
          },
          helpers: [{
            bone: "leftUpperArmBack",
            flexion: null,
            abduction: null,
            twist: null,
            scale: { x: 1.5, y: 0.5, z: 1.25 },
          }],
        };
        const turns: IAutoMoviePose[] = [];
        for (const axis of ["flexion", "abduction", "twist"] as const)
          for (let angle: number = 125; angle < 180; ++angle)
            turns.push({
              ...scaled,
              helpers: [{
                bone: "leftUpperArmBack",
                flexion: 10,
                abduction: 15,
                twist: 20,
                [axis]: angle,
              }],
            });
        for (const pose of [neutral, scaled, ...turns, neutral, scaled]) {
          instance.applyPose(pose);
          const part: THREE.SkinnedMesh = instance.model.parts.get("skin") as THREE.SkinnedMesh;
          part.morphTargetInfluences![0] = 0.5;
          reader.read(renderer, (_id: string, piece: THREE.SkinnedMesh, xyz: Float32Array): void => {
            for (let i: number = 0; i < xyz.length / 3; ++i) {
              const gpu: THREE.Vector3 = new THREE.Vector3().fromArray(xyz, 3 * i);
              const cpu: THREE.Vector3 = piece.getVertexPosition(i, new THREE.Vector3());
              errors.push(gpu.distanceTo(cpu));
              if (i === 0 && (pose === neutral || pose === scaled)) {
                // The morphed point (0.5, 2.125, 0) has displacement
                // (0.25, 0.375, 0) from the pivot. Rest X points along +Y.
                const expected: THREE.Vector3 = pose === neutral
                  ? new THREE.Vector3(0.5, 2.125, 0)
                  : new THREE.Vector3(0.375, 2.3125, 0);
                errors.push(gpu.distanceTo(expected));
              }
            }
          });
        }
        const failure: Error = new Error("Stop after one read");
        try {
          reader.read(renderer, (): never => { throw failure; });
          throw new Error("The visitor did not run");
        } catch (error) {
          if (error !== failure) throw error;
        }
        if (renderer.getRenderTarget() !== target ||
            renderer.getClearColor(new THREE.Color()).getHex() !== 0x698532 ||
            renderer.getClearAlpha() !== 0.35)
          throw new Error("Readback changed the caller's renderer state.");
      } finally {
        reader.dispose();
        instance.dispose();
        prepared.dispose();
      }
    }
    return errors;
  } finally {
    renderer.setRenderTarget(null);
    target.dispose();
    renderer.dispose();
  }
}
