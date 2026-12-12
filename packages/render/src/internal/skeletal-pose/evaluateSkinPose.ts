import * as THREE from "three";

import { EMPTY_SKIN_MORPH_INFLUENCES } from "./EMPTY_SKIN_MORPH_INFLUENCES";
import { EMPTY_SKIN_MORPH_TARGETS } from "./EMPTY_SKIN_MORPH_TARGETS";
import type { ISkinPose } from "./ISkinPose";
import type { ISkinPoseMesh } from "./ISkinPoseMesh";
import type { ISkinPoseMorph } from "./ISkinPoseMorph";
import type { ISkinPoseSkin } from "./ISkinPoseSkin";
import { SKIN_GPU_RELATIVE_ERROR } from "./SKIN_GPU_RELATIVE_ERROR";
import { SKIN_JOINT_STRIDE } from "./SKIN_JOINT_STRIDE";
import type { SkinPoseAttribute } from "./SkinPoseAttribute";
import { blendDualSkinVertex } from "./blendDualSkinVertex";
import { blendLinearSkinVertex } from "./blendLinearSkinVertex";
import { isNonzeroInfluence } from "./isNonzeroInfluence";
import { prepareSkinPoseSkin } from "./prepareSkinPoseSkin";
import { readPackedSkinAttribute } from "./readPackedSkinAttribute";
import { readSkinAttributeVersion } from "./readSkinAttributeVersion";
import { refreshSkinPosePalette } from "./refreshSkinPosePalette";
import { sameSkinPoseMorphs } from "./sameSkinPoseMorphs";

/**
 * Bring the pose's vertices to the current key: the skin, the joint table, the
 * position attribute and the live morphs. Bulk queries can pass
 * `checkMatrices` to compare the live matrices explicitly; repeated point
 * queries follow the writer's revision.
 *
 * Each vertex is morphed through three's own query when any influence is
 * live, read from the buffers directly otherwise, then blended linearly or as
 * a dual quaternion. The posed box, the radius about its centre and the GPU
 * rounding padding at the largest coordinate follow from the cache.
 */
export function evaluateSkinPose(
  pose: ISkinPose,
  checkMatrices: boolean = false,
): void {
  const mesh: ISkinPoseMesh = pose.mesh;
  const geometry: THREE.BufferGeometry = mesh.geometry;
  const { indices, weights, used }: ISkinPoseSkin = prepareSkinPoseSkin(pose);
  if (
    checkMatrices ||
    pose.palettePending ||
    pose.paletteMethod !== mesh.method ||
    pose.paletteSkeleton !== mesh.skeleton
  )
    refreshSkinPosePalette(pose, used);

  const position: SkinPoseAttribute = geometry.attributes.position!;
  const version: number = readSkinAttributeVersion(position);
  const targets: SkinPoseAttribute[] =
    geometry.morphAttributes.position ?? EMPTY_SKIN_MORPH_TARGETS;
  const influences: number[] =
    mesh.morphTargetInfluences ?? EMPTY_SKIN_MORPH_INFLUENCES;
  const morphing: boolean =
    targets.length !== 0 && influences.some(isNonzeroInfluence);
  const relative: boolean = geometry.morphTargetsRelative;
  if (
    pose.posePosition?.attribute === position &&
    pose.posePosition.version === version &&
    (morphing
      ? pose.poseMorphsRelative === relative &&
        sameSkinPoseMorphs(pose.poseMorphs, targets, influences)
      : pose.poseMorphs.length === 0)
  )
    return;

  pose.posePosition = { attribute: position, version };
  pose.poseMorphsRelative = relative;
  pose.poseMorphs = morphing
    ? targets.map((attribute: SkinPoseAttribute, i: number): ISkinPoseMorph => ({
        attribute,
        version: readSkinAttributeVersion(attribute),
        weight: influences[i]!,
      }))
    : [];
  const count: number = position.count;
  const t: Float64Array = pose.palette;

  if (pose.posed.length !== count * 3) pose.posed = new Float32Array(count * 3);
  const morph: (index: number, target: THREE.Vector3) => THREE.Vector3 =
    THREE.Mesh.prototype.getVertexPosition;
  const dual: boolean = mesh.method === "dual-quaternion";
  const posed: Float32Array = pose.posed;
  const p: THREE.TypedArray | null = readPackedSkinAttribute(position, 3);
  const s: THREE.TypedArray | null = readPackedSkinAttribute(indices, 4);
  const w: THREE.TypedArray | null = readPackedSkinAttribute(weights, 4);
  let minX: number = Infinity;
  let minY: number = Infinity;
  let minZ: number = Infinity;
  let maxX: number = -Infinity;
  let maxY: number = -Infinity;
  let maxZ: number = -Infinity;
  for (let v: number = 0; v < count; ++v) {
    let px: number;
    let py: number;
    let pz: number;
    if (morphing) {
      morph.call(mesh, v, _point);
      px = _point.x;
      py = _point.y;
      pz = _point.z;
    } else if (p !== null) {
      px = p[v * 3]!;
      py = p[v * 3 + 1]!;
      pz = p[v * 3 + 2]!;
    } else {
      px = position.getX(v);
      py = position.getY(v);
      pz = position.getZ(v);
    }
    const a: number =
      (s !== null ? s[v * 4]! : indices.getX(v)) * SKIN_JOINT_STRIDE;
    const b: number =
      (s !== null ? s[v * 4 + 1]! : indices.getY(v)) * SKIN_JOINT_STRIDE;
    const c: number =
      (s !== null ? s[v * 4 + 2]! : indices.getZ(v)) * SKIN_JOINT_STRIDE;
    const d: number =
      (s !== null ? s[v * 4 + 3]! : indices.getW(v)) * SKIN_JOINT_STRIDE;
    const wa: number = w !== null ? w[v * 4]! : weights.getX(v);
    const wb: number = w !== null ? w[v * 4 + 1]! : weights.getY(v);
    const wc: number = w !== null ? w[v * 4 + 2]! : weights.getZ(v);
    const wd: number = w !== null ? w[v * 4 + 3]! : weights.getW(v);
    if (dual)
      blendDualSkinVertex(t, a, b, c, d, wa, wb, wc, wd, px, py, pz, true, posed, v * 3, pose.stretch);
    else
      blendLinearSkinVertex(t, a, b, c, d, wa, wb, wc, wd, px, py, pz, posed, v * 3);
    const x: number = posed[v * 3]!;
    const y: number = posed[v * 3 + 1]!;
    const z: number = posed[v * 3 + 2]!;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  if (count === 0) pose.extent.makeEmpty();
  else {
    pose.extent.min.set(minX, minY, minZ);
    pose.extent.max.set(maxX, maxY, maxZ);
  }

  // Radius about the box centre and the error scale, from the cache.
  const cx: number = (minX + maxX) / 2;
  const cy: number = (minY + maxY) / 2;
  const cz: number = (minZ + maxZ) / 2;
  let farthest: number = 0;
  for (let i: number = 0; i < posed.length; i += 3) {
    const dx: number = posed[i]! - cx;
    const dy: number = posed[i + 1]! - cy;
    const dz: number = posed[i + 2]! - cz;
    const squared: number = dx * dx + dy * dy + dz * dz;
    if (squared > farthest) farthest = squared;
  }
  pose.radius = count === 0 ? 0 : Math.sqrt(farthest);
  pose.padding =
    count === 0
      ? 0
      : Math.max(-minX, maxX, -minY, maxY, -minZ, maxZ, 0) *
        SKIN_GPU_RELATIVE_ERROR;
}

const _point: THREE.Vector3 = new THREE.Vector3();
