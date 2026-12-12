import type { IAutoMovieHumanBonePlacement } from "@automovie/interface";
import type * as THREE from "three";

import type { IHumanPolygonPoseOutput } from "./IHumanPolygonPoseOutput";
import type { IHumanPolygonPoseSlot } from "./IHumanPolygonPoseSlot";
import { indexHumanPolygonPose } from "./indexHumanPolygonPose";
import { validatePlacement } from "./validatePlacement";

/**
 * Bind each admitted opening slot to its surface and diagnostic groups.
 *
 * A complete name match proves uniqueness and required-joint coverage. Each
 * sample still admits the borrowed placement values before changing the drawing.
 * Callers propagate the resulting local transforms together with actor staging.
 *
 * Binding the targets once and writing only their locals per sample follows
 * three.js/src/animation/PropertyBinding.js:PropertyBinding.bind, as
 * AnimationMixer._bindAction reuses it; the world matrices are composed later,
 * in the drawing's one world pass.
 */
export function prepareHumanPolygonPose(
  object: THREE.Group,
  bindings: ReadonlyMap<string, readonly THREE.Object3D[]>,
  required: readonly string[],
  opening: ReadonlyMap<string, IAutoMovieHumanBonePlacement>,
  chestDepth?: number,
): (output: IHumanPolygonPoseOutput) => void {
  const slots: IHumanPolygonPoseSlot[] = Array.from(
    opening.keys(),
    (bone: string): IHumanPolygonPoseSlot => ({
      bone,
      targets: bindings.get(bone),
    }),
  );
  return (output: IHumanPolygonPoseOutput): void => {
    const { posed }: IHumanPolygonPoseOutput = output;
    const compression: number =
      chestDepth === undefined
        ? 0
        : Math.min(chestDepth, Math.max(0, output.compression ?? 0));
    if (posed.length === slots.length) {
      let i: number = 0;
      for (; i < slots.length; ++i) {
        const placement: IAutoMovieHumanBonePlacement = posed[i]!;
        if (placement.bone !== slots[i]!.bone) break;
        validatePlacement(placement);
      }
      if (i === slots.length) {
        for (let j: number = 0; j < slots.length; ++j) {
          const { targets }: IHumanPolygonPoseSlot = slots[j]!;
          if (targets !== undefined) place(posed[j]!, targets, compression);
        }
        return;
      }
    }

    const placements: ReadonlyMap<string, IAutoMovieHumanBonePlacement> =
      indexHumanPolygonPose(posed, required);
    for (const [bone, targets] of bindings)
      place(placements.get(bone)!, targets, compression);
  };

  /**
   * Write a bone's flat groups, keeping the chest back fixed as it compresses.
   *
   * The chest's +X depth shrinks from `D` to `D - c` and its center moves back
   * by `c / 2` along the placed forward axis. Unchanged quaternions skip
   * `Quaternion.set` so `three.js` r187 `src/core/Object3D.js:onQuaternionChange`
   * (MIT) does not recompute Euler angles via `setFromQuaternion`, following
   * Godot's `Node3D::set_quaternion` dirty guard (`godot/scene/3d/node_3d.cpp`,
   * MIT), while `Object.is` preserves bit-exact `-0`/`+0` parity.
   */
  function place(
    placement: IAutoMovieHumanBonePlacement,
    targets: readonly THREE.Object3D[],
    compression: number,
  ): void {
    const flattened: boolean = placement.bone === "chest" && compression > 0;
    const position: IAutoMovieHumanBonePlacement["position"] =
      placement.position;
    const rotation: IAutoMovieHumanBonePlacement["rotation"] =
      placement.rotation;
    const { x: px, y: py, z: pz } = position;
    const { x: qx, y: qy, z: qz, w: qw } = rotation;
    const fx: number = flattened
      ? px - (compression / 2) * (1 - 2 * (qy * qy + qz * qz))
      : px;
    const fy: number = flattened
      ? py - (compression / 2) * (2 * (qx * qy + qw * qz))
      : py;
    const fz: number = flattened
      ? pz - (compression / 2) * (2 * (qx * qz - qw * qy))
      : pz;
    const sx: number = flattened
      ? (chestDepth! - compression) / chestDepth!
      : 1;
    for (let t: number = 0; t < targets.length; ++t) {
      const target: THREE.Object3D = targets[t]!;
      target.position.set(fx, fy, fz);
      const q: THREE.Quaternion = target.quaternion;
      if (
        !Object.is(q.x, qx) ||
        !Object.is(q.y, qy) ||
        !Object.is(q.z, qz) ||
        !Object.is(q.w, qw)
      )
        q.set(qx, qy, qz, qw);
      if (flattened) target.scale.set(sx, 1, 1);
      else if (
        target.scale.x !== 1 ||
        target.scale.y !== 1 ||
        target.scale.z !== 1
      )
        target.scale.set(1, 1, 1);
      // The drawing's world pass composes these locals, even when hidden.
      if (!target.matrixAutoUpdate || target.parent?.parent !== object)
        target.updateMatrix();
    }
  }
}
