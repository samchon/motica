import {
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanBindBone,
  IAutoMovieHumanBonePlacement,
  IAutoMovieHumanCanonicalBody,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieSkeletonTopology,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanCanonicalBodyFlip } from "./humanCanonicalBodyFlip";
import { humanCanonicalBodyVector } from "./humanCanonicalBodyVector";

/**
 * Prepare one body's repeated placements in Human's registered frame.
 *
 * Pre-indexes carrier indices and local joint offsets once into flat arrays
 * (following `ozz-animation`'s flat pre-indexed joint traversal,
 * `ozz-animation/src/animation/runtime/local_to_model_job.cc`, MIT) and fuses
 * carrier offset rotation with reflection into Human's display frame without
 * intermediate `IPlacement`, `Vector3` or `Quaternion` allocations per bone.
 */
export function humanCanonicalBodyPrepareDisplay(
  body: IAutoMovieHumanCanonicalBody.IBody,
): IAutoMovieHumanCanonicalBody.IDisplay {
  const bones: IAutoMovieHumanBindBone[] = body.joints.map(
    (j: IAutoMovieHumanCanonicalBody.IJoint): IAutoMovieHumanBindBone => ({
      bone: j.bone,
      parent: j.parent,
      position: humanCanonicalBodyFlip(j.position),
      tip: j.tip === null ? null : humanCanonicalBodyFlip(j.tip),
      radius: j.radius,
      ...(j.heel === undefined ? {} : { heel: humanCanonicalBodyFlip(j.heel) }),
    }),
  );
  const rest: Map<AutoMovieHumanoidBone, IAutoMovieVector3> = new Map();
  for (const bone of body.skeleton.bones)
    rest.set(
      bone.bone,
      AutoMovieEngineVector3.add(
        bone.parent === null
          ? AutoMovieEngineVector3.create(0, 0, 0)
          : rest.get(bone.parent)!,
        bone.rest.translation,
      ),
    );
  const topology: IAutoMovieSkeletonTopology =
    AutoMovieEngineKinematics.indexSkeletonTopology(body.skeleton);
  const count: number = body.joints.length;
  const jointNames: string[] = new Array<string>(count);
  const carrierIndices: Int32Array = new Int32Array(count);
  const offsets: IAutoMovieVector3[] = new Array<IAutoMovieVector3>(count);
  const hasOffset: Uint8Array = new Uint8Array(count);
  for (let i: number = 0; i < count; ++i) {
    const joint: IAutoMovieHumanCanonicalBody.IJoint = body.joints[i]!;
    jointNames[i] = joint.bone;
    carrierIndices[i] = topology.reachableBones.indexOf(joint.carrier);
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      humanCanonicalBodyVector(joint.position),
      rest.get(joint.carrier)!,
    );
    offsets[i] = offset;
    hasOffset[i] =
      offset.x !== 0 || offset.y !== 0 || offset.z !== 0 ? 1 : 0;
  }
  const resolvePose: (pose: IAutoMoviePose) => IAutoMovieResolvedBone[] =
    AutoMovieEngineKinematics.prepareResolvePose(
      body.skeleton,
      AutoMovieEngineHumanoidJointAxes,
      AutoMovieEngineHumanoidRestFrame,
      topology,
    );
  return {
    bones,
    posed: (pose: IAutoMoviePose): IAutoMovieHumanBonePlacement[] => {
      const resolved: IAutoMovieResolvedBone[] = resolvePose(pose);
      const out: IAutoMovieHumanBonePlacement[] =
        new Array<IAutoMovieHumanBonePlacement>(count);
      for (let i: number = 0; i < count; ++i) {
        const r: IAutoMovieResolvedBone = resolved[carrierIndices[i]!]!;
        const wp: IAutoMovieVector3 = r.worldPosition;
        const wr: IAutoMovieQuaternion = r.worldRotation;
        let px: number = wp.x;
        let py: number = wp.y;
        let pz: number = wp.z;
        if (hasOffset[i] === 1) {
          const offset: IAutoMovieVector3 = offsets[i]!;
          const ox: number = offset.x;
          const oy: number = offset.y;
          const oz: number = offset.z;
          const tx: number = 2 * (wr.y * oz - wr.z * oy);
          const ty: number = 2 * (wr.z * ox - wr.x * oz);
          const tz: number = 2 * (wr.x * oy - wr.y * ox);
          const rx: number = ox + wr.w * tx + (wr.y * tz - wr.z * ty);
          const ry: number = oy + wr.w * ty + (wr.z * tx - wr.x * tz);
          const rz: number = oz + wr.w * tz + (wr.x * ty - wr.y * tx);
          if (
            Math.abs(rx) < Infinity &&
            Math.abs(ry) < Infinity &&
            Math.abs(rz) < Infinity
          ) {
            px += rx;
            py += ry;
            pz += rz;
          } else {
            const rotated: IAutoMovieVector3 =
              AutoMovieEngineQuaternion.rotateVector(wr, offset);
            px += rotated.x;
            py += rotated.y;
            pz += rotated.z;
          }
        }
        out[i] = {
          bone: jointNames[i]!,
          position: { x: pz, y: py, z: px },
          rotation: { x: -wr.z, y: -wr.y, z: -wr.x, w: wr.w },
        };
      }
      return out;
    },
  };
}
