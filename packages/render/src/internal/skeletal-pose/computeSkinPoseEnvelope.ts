import * as THREE from "three";

import type { ISkinPose } from "./ISkinPose";
import { SKIN_ENVELOPE_MINIMUM_ALIGNMENT } from "./SKIN_ENVELOPE_MINIMUM_ALIGNMENT";
import { SKIN_GPU_RELATIVE_ERROR } from "./SKIN_GPU_RELATIVE_ERROR";
import { SKIN_JOINT_STRIDE } from "./SKIN_JOINT_STRIDE";
import { SKIN_STRETCH_STRIDE } from "./SKIN_STRETCH_STRIDE";
import type { SkinPoseAttribute } from "./SkinPoseAttribute";

/**
 * Write the pose's joint-only sphere from the weighted joints' images of the
 * rest sphere's centre, or return false when no useful bound follows.
 *
 * A dual blend whose least pairwise rotation alignment |q_k . q_l|, the
 * diagonal included, is at or below {@link SKIN_ENVELOPE_MINIMUM_ALIGNMENT} is refused
 * before the anchor is solved, as is a skin without weighted joints. The rest
 * sphere is recomputed only when the position attribute or its version
 * changed. The anchor is the joint image whose farthest other image is
 * nearest, the lowest slot on a tie; the radius is the rest radius, grown by
 * the joints' scale or stretch, plus that spread over the alignment, padded
 * for GPU float32 rounding.
 */
export function computeSkinPoseEnvelope(
  pose: ISkinPose,
  used: Int32Array,
  position: SkinPoseAttribute,
  version: number,
): boolean {
  if (used.length === 0) return false;
  const t: Float64Array = pose.palette;
  let least: number = 1;
  if (pose.paletteMethod === "dual-quaternion") {
    // Include the diagonal, preserving the same bound for rounded rotations.
    for (let i: number = 0; i < used.length; ++i) {
      const a: number = used[i]! * SKIN_JOINT_STRIDE + 16;
      for (let j: number = i; j < used.length; ++j) {
        const b: number = used[j]! * SKIN_JOINT_STRIDE + 16;
        const dot: number = Math.abs(
          t[a]! * t[b]! +
          t[a + 1]! * t[b + 1]! +
          t[a + 2]! * t[b + 2]! +
          t[a + 3]! * t[b + 3]!,
        );
        if (dot < least) least = dot;
      }
    }
    if (least <= SKIN_ENVELOPE_MINIMUM_ALIGNMENT) return false;
  }
  if (
    pose.restPosition?.attribute !== position ||
    pose.restPosition.version !== version
  ) {
    _box.makeEmpty();
    for (let v: number = 0; v < position.count; ++v)
      _box.expandByPoint(_point.fromBufferAttribute(position, v));
    _box.getCenter(pose.rest.center);
    let farthest: number = 0;
    for (let v: number = 0; v < position.count; ++v)
      farthest = Math.max(
        farthest,
        pose.rest.center.distanceToSquared(
          _point.fromBufferAttribute(position, v),
        ),
      );
    pose.rest.radius = Math.sqrt(farthest);
    pose.restPosition = { attribute: position, version };
  }
  // Each weighted joint's image of the rest centre; the anchor is the one
  // whose farthest other image is nearest, lowest slot on a tie.
  const images: THREE.Vector3[] = [];
  for (const slot of used) {
    _matrix.fromArray(t, slot * SKIN_JOINT_STRIDE);
    images.push(pose.rest.center.clone().applyMatrix4(_matrix));
  }
  const reaches: Float64Array = new Float64Array(images.length);
  for (let i: number = 0; i < images.length; ++i) {
    const image: THREE.Vector3 = images[i]!;
    for (let j: number = i + 1; j < images.length; ++j) {
      const distance: number = image.distanceTo(images[j]!);
      reaches[i] = Math.max(reaches[i]!, distance);
      reaches[j] = Math.max(reaches[j]!, distance);
    }
  }
  let anchor: number = 0;
  let spread: number = Infinity;
  for (const [k, reach] of reaches.entries()) {
    if (reach < spread) {
      spread = reach;
      anchor = k;
    }
  }
  pose.envelope.center.copy(images[anchor]!);
  const radius: number = reachOf(pose, used) + spread / least;
  pose.envelope.radius =
    radius + (pose.envelope.center.length() + radius) * SKIN_GPU_RELATIVE_ERROR;
  return true;
}

/**
 * How far a rest point within the rest sphere lands from its joint's image of
 * the rest centre before the spread between joints.
 *
 * A rigid joint keeps the rest radius `r`. A linear joint's matrix `A` may
 * scale (a helper's stretch bone): its spectral norm, the square root of the
 * largest eigenvalue of `A^T A`, is at most `sqrt(1 + |A^T A - I|_F)` by
 * Weyl's inequality. A dual blend first moves a point to the weighted mean of
 * its stretched images `S_k p`, which lies within `r (1 + |S_k - I|_F) + |S_k c
 * - c|` of the centre `c` for the worst weighted `S_k`, and then blends
 * rigidly.
 */
function reachOf(pose: ISkinPose, used: Int32Array): number {
  const r: number = pose.rest.radius;
  const c: THREE.Vector3 = pose.rest.center;
  if (pose.paletteMethod === "dual-quaternion") {
    const s: Float64Array | null = pose.stretch;
    if (s === null) return r;
    let grow: number = 0;
    let shift: number = 0;
    for (const slot of used) {
      const o: number = slot * SKIN_STRETCH_STRIDE;
      let frobenius: number = 0;
      for (let row: number = 0; row < 3; ++row)
        for (let column: number = 0; column < 3; ++column) {
          const departure: number =
            s[o + row * 4 + column]! - (row === column ? 1 : 0);
          frobenius += departure * departure;
        }
      grow = Math.max(grow, Math.sqrt(frobenius));
      shift = Math.max(
        shift,
        Math.hypot(
          s[o]! * c.x + s[o + 1]! * c.y + s[o + 2]! * c.z + s[o + 3]! - c.x,
          s[o + 4]! * c.x + s[o + 5]! * c.y + s[o + 6]! * c.z + s[o + 7]! - c.y,
          s[o + 8]! * c.x + s[o + 9]! * c.y + s[o + 10]! * c.z + s[o + 11]! - c.z,
        ),
      );
    }
    return r * (1 + grow) + shift;
  }
  const t: Float64Array = pose.palette;
  let norm: number = 1;
  for (const slot of used) {
    const o: number = slot * SKIN_JOINT_STRIDE;
    let frobenius: number = 0;
    for (let i: number = 0; i < 3; ++i)
      for (let j: number = 0; j < 3; ++j) {
        // (A^T A)_ij: column i of A dotted with column j.
        const gram: number =
          t[o + i * 4]! * t[o + j * 4]! +
          t[o + i * 4 + 1]! * t[o + j * 4 + 1]! +
          t[o + i * 4 + 2]! * t[o + j * 4 + 2]!;
        const departure: number = gram - (i === j ? 1 : 0);
        frobenius += departure * departure;
      }
    norm = Math.max(norm, Math.sqrt(1 + Math.sqrt(frobenius)));
  }
  return r * norm;
}

const _matrix: THREE.Matrix4 = new THREE.Matrix4();

const _point: THREE.Vector3 = new THREE.Vector3();

const _box: THREE.Box3 = new THREE.Box3();
