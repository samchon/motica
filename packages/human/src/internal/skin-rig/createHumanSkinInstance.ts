import {
  AutoMovieEngineKinematics,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinJoint,
  IAutoMovieBone,
  IAutoMovieHumanMaterialCoordinate,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanSkinInstance,
  IAutoMovieHumanSkinInstancePatch,
  IAutoMovieHumanSkinInstanceSnapshot,
  IAutoMovieHumanSkinInstanceStats,
  IAutoMovieHumanSkinInstanceUpdateResult,
  IAutoMovieHumanSkinWeightBinding,
  IAutoMovieJointPose,
  IAutoMovieMeshMorphTarget,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieSkinRollHelper,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanResultFailure } from "../result/humanResultFailure";

/**
 * Create an independent mutable pose instance backed by an immutable prepared
 * realistic Human shape.
 */
export function createHumanSkinInstance(
  prepared: IAutoMovieHumanPreparedSkin,
): IAutoMovieHumanSkinInstance {
  const bonesByName: Map<AutoMovieHumanoidBone, IAutoMovieBone> = new Map(
    prepared.skeleton.bones.map(
      (b: IAutoMovieBone): [AutoMovieHumanoidBone, IAutoMovieBone] => [
        b.bone,
        b,
      ],
    ),
  );
  const resolvePose = AutoMovieEngineKinematics.prepareResolvePose(
    prepared.skeleton,
    prepared.jointAxes,
    prepared.restFrames,
  );
  const skinInto = AutoMovieEngineSkinning.prepareSkinMeshInto(
    prepared.bodyMesh,
    prepared.restBones,
  );
  const targets: readonly IAutoMovieMeshMorphTarget[] =
    prepared.bodyMesh.targets ?? [];
  const readDrivenMorphs =
    AutoMovieEngineSkinning.prepareMorphTargetWeights(targets);
  const targetIndexByName: Map<string, number> = new Map(
    targets.map(
      (t: IAutoMovieMeshMorphTarget, index: number): [string, number] => [
        t.name,
        index,
      ],
    ),
  );
  const drivenTargetNames: Set<string> = new Set(
    targets
      .filter((t) => t.driver !== undefined && t.driver !== null)
      .map((t) => t.name),
  );
  const restByBone: Map<AutoMovieHumanoidBone, IAutoMovieResolvedBone> = new Map(
    prepared.restBones.map(
      (b: IAutoMovieResolvedBone): [
        AutoMovieHumanoidBone,
        IAutoMovieResolvedBone,
      ] => [b.bone, b],
    ),
  );
  const helpersByName: Map<string, IAutoMovieSkinRollHelper> = new Map(
    (prepared.bodyMesh.skin?.rollHelpers ?? []).map(
      (h: IAutoMovieSkinRollHelper): [string, IAutoMovieSkinRollHelper] => [
        h.name,
        h,
      ],
    ),
  );

  let disposed: boolean = false;
  let poseRevision: number = 0;
  let poseUpdates: number = 0;
  let currentPose: IAutoMoviePose = {
    skeleton: prepared.skeleton.id,
    root: null,
    joints: [],
  };
  let expressionWeights: Record<string, number> = {};

  // Cached per poseRevision; allocated once per instance, released on dispose.
  let cachedRevision: number = -1;
  let cachedBones: readonly IAutoMovieResolvedBone[] = prepared.restBones;
  let cachedMorphs: (number | undefined)[] = readDrivenMorphs(currentPose);
  let positionBuffer: Float64Array | null = new Float64Array(
    prepared.bodyMesh.positions.length,
  );

  function assertAlive(): void {
    if (disposed)
      throw new Error("IAutoMovieHumanSkinInstance has been disposed");
  }

  function ensureEvaluated(): void {
    assertAlive();
    if (cachedRevision === poseRevision) return;
    cachedBones = resolvePose(currentPose);
    const driven: (number | undefined)[] = readDrivenMorphs(currentPose);
    for (const [name, value] of Object.entries(expressionWeights)) {
      const idx: number | undefined = targetIndexByName.get(name);
      if (idx !== undefined) driven[idx] = value;
    }
    cachedMorphs = driven;
    skinInto(cachedBones, positionBuffer!, cachedMorphs);
    cachedRevision = poseRevision;
  }

  function validateExpressions(
    weights: Readonly<Record<string, number>>,
  ): string | null {
    for (const [name, value] of Object.entries(weights)) {
      if (!Number.isFinite(value))
        return `expression weight "${name}" is not finite`;
      if (drivenTargetNames.has(name))
        return `target "${name}" is pose-driven and cannot be overridden as an expression`;
    }
    return null;
  }

  function refuseUpdate(
    reason: string,
    path: string,
    value: unknown,
    expected: string,
  ): IAutoMovieHumanSkinInstanceUpdateResult {
    return {
      ...humanResultFailure(
        reason,
        path,
        value,
        expected,
        "mesh",
      ),
      value: { revision: poseRevision },
    };
  }

  function commitState(
    nextPose: IAutoMoviePose,
    nextExpressions: Record<string, number>,
  ): IAutoMovieHumanSkinInstanceUpdateResult {
    if (disposed)
      return refuseUpdate("instance has been disposed", "$instance.disposed", disposed, "an active skin instance");
    const poseError: string | null = validatePoseAdmission(
      nextPose,
      prepared.skeleton.id,
      bonesByName,
    );
    if (poseError !== null)
      return refuseUpdate(poseError, "$input.pose", nextPose, "a pose admitted by the prepared skeleton");
    const exprError: string | null = validateExpressions(nextExpressions);
    if (exprError !== null)
      return refuseUpdate(exprError, "$input.expressionWeights", nextExpressions, "admitted expression weights");
    currentPose = clonePose(nextPose);
    expressionWeights = { ...nextExpressions };
    poseRevision += 1;
    poseUpdates += 1;
    return { success: true, value: { revision: poseRevision } };
  }

  function resolveJointRigidTransform(
    joint: AutoMovieSkinJoint,
    posedByBone: ReadonlyMap<AutoMovieHumanoidBone, IAutoMovieResolvedBone>,
  ): { rotation: IAutoMovieQuaternion; translation: IAutoMovieVector3 } {
    const helper: IAutoMovieSkinRollHelper | undefined =
      helpersByName.get(joint);
    if (helper !== undefined) {
      const pRest = restByBone.get(helper.parent)!;
      const sRest = restByBone.get(helper.source)!;
      const pPosed = posedByBone.get(helper.parent)!;
      const sPosed = posedByBone.get(helper.source)!;
      const restOff = rotatePoint(pRest.worldRotation, helper.rest.translation);
      const restPos: IAutoMovieVector3 = {
        x: pRest.worldPosition.x + restOff.x,
        y: pRest.worldPosition.y + restOff.y,
        z: pRest.worldPosition.z + restOff.z,
      };
      const restRot = mulQuat(pRest.worldRotation, helper.rest.rotation);
      const localRot = AutoMovieEngineSkinning.resolveRollHelperRotation(
        sRest.localRotation,
        sPosed.localRotation,
        helper,
      );
      const posedOff = rotatePoint(
        pPosed.worldRotation,
        helper.rest.translation,
      );
      const posedPos: IAutoMovieVector3 = {
        x: pPosed.worldPosition.x + posedOff.x,
        y: pPosed.worldPosition.y + posedOff.y,
        z: pPosed.worldPosition.z + posedOff.z,
      };
      const posedRot = mulQuat(pPosed.worldRotation, localRot);
      const rotation = mulQuat(posedRot, invQuat(restRot));
      const turned = rotatePoint(rotation, restPos);
      return {
        rotation,
        translation: {
          x: posedPos.x - turned.x,
          y: posedPos.y - turned.y,
          z: posedPos.z - turned.z,
        },
      };
    }
    const bone = joint as AutoMovieHumanoidBone;
    const r = restByBone.get(bone)!;
    const p = posedByBone.get(bone)!;
    const rotation = mulQuat(p.worldRotation, invQuat(r.worldRotation));
    const turned = rotatePoint(rotation, r.worldPosition);
    return {
      rotation,
      translation: {
        x: p.worldPosition.x - turned.x,
        y: p.worldPosition.y - turned.y,
        z: p.worldPosition.z - turned.z,
      },
    };
  }

  return {
    get prepared(): IAutoMovieHumanPreparedSkin {
      return prepared;
    },
    get poseRevision(): number {
      return poseRevision;
    },
    get disposed(): boolean {
      return disposed;
    },
    get stats(): IAutoMovieHumanSkinInstanceStats {
      return {
        poseUpdates,
        anatomyGenerations: 0,
        bindPreparations: 0,
      };
    },
    snapshot(): IAutoMovieHumanSkinInstanceSnapshot {
      assertAlive();
      return {
        revision: poseRevision,
        pose: clonePose(currentPose),
        expressionWeights: { ...expressionWeights },
      };
    },
    applyPose(pose: IAutoMoviePose): IAutoMovieHumanSkinInstanceUpdateResult {
      return commitState(pose, expressionWeights);
    },
    patch(
      patch: IAutoMovieHumanSkinInstancePatch,
    ): IAutoMovieHumanSkinInstanceUpdateResult {
      if (disposed)
        return refuseUpdate("instance has been disposed", "$instance.disposed", disposed, "an active skin instance");
      const nextPose: IAutoMoviePose = clonePose(currentPose);
      if (patch.root !== undefined) nextPose.root = patch.root;
      if (patch.compression !== undefined)
        nextPose.compression = patch.compression;
      if (patch.joints !== undefined) {
        const merged: Map<AutoMovieHumanoidBone, IAutoMovieJointPose> = new Map(
          nextPose.joints.map(
            (j: IAutoMovieJointPose): [
              AutoMovieHumanoidBone,
              IAutoMovieJointPose,
            ] => [j.bone, j],
          ),
        );
        const patchSeen: Set<AutoMovieHumanoidBone> = new Set();
        for (const j of patch.joints) {
          if (patchSeen.has(j.bone))
            return refuseUpdate(`patch duplicates joint "${j.bone}"`, "$input.joints", j.bone, "one edit per joint");
          patchSeen.add(j.bone);
          merged.set(j.bone, { ...j });
        }
        nextPose.joints = [...merged.values()];
      }
      const nextExpressions: Record<string, number> =
        patch.expressionWeights === undefined
          ? expressionWeights
          : { ...expressionWeights, ...patch.expressionWeights };
      return commitState(nextPose, nextExpressions);
    },
    restore(
      snapshot: IAutoMovieHumanSkinInstanceSnapshot,
    ): IAutoMovieHumanSkinInstanceUpdateResult {
      return commitState(snapshot.pose, { ...snapshot.expressionWeights });
    },
    positions(): Float64Array {
      ensureEvaluated();
      return positionBuffer!;
    },
    resolvedBones(): readonly IAutoMovieResolvedBone[] {
      ensureEvaluated();
      return cachedBones;
    },
    morphWeights(): readonly (number | undefined)[] {
      ensureEvaluated();
      return cachedMorphs;
    },
    skinPoint(
      coord: IAutoMovieHumanMaterialCoordinate,
      restPoint: IAutoMovieVector3,
    ): IAutoMovieVector3 {
      ensureEvaluated();
      const binding: IAutoMovieHumanSkinWeightBinding =
        prepared.evaluateWeight(coord);
      const posedByBone: Map<AutoMovieHumanoidBone, IAutoMovieResolvedBone> =
        new Map(
          cachedBones.map(
            (b: IAutoMovieResolvedBone): [
              AutoMovieHumanoidBone,
              IAutoMovieResolvedBone,
            ] => [b.bone, b],
          ),
        );
      let x: number = 0;
      let y: number = 0;
      let z: number = 0;
      let total: number = 0;
      for (let k: number = 0; k < 4; ++k) {
        const w: number = binding.weights[k]!;
        if (w === 0) continue;
        const t = resolveJointRigidTransform(binding.joints[k]!, posedByBone);
        const moved = rotatePoint(t.rotation, restPoint);
        x += w * (moved.x + t.translation.x);
        y += w * (moved.y + t.translation.y);
        z += w * (moved.z + t.translation.z);
        total += w;
      }
      const inv: number = total > 0 ? 1 / total : 1;
      return { x: x * inv, y: y * inv, z: z * inv };
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      positionBuffer = null;
      cachedBones = [];
      cachedMorphs = [];
    },
  };
}

function clonePose(pose: IAutoMoviePose): IAutoMoviePose {
  return {
    skeleton: pose.skeleton,
    root:
      pose.root === null
        ? null
        : {
            translation: { ...pose.root.translation },
            rotation: { ...pose.root.rotation },
            scale: { ...pose.root.scale },
          },
    joints: pose.joints.map(
      (j: IAutoMovieJointPose): IAutoMovieJointPose => ({
        bone: j.bone,
        flexion: j.flexion,
        abduction: j.abduction,
        twist: j.twist,
      }),
    ),
    ...(pose.compression === undefined ? {} : { compression: pose.compression }),
  };
}

function isFiniteNumber(value: number | null | undefined): boolean {
  return value === null || value === undefined || Number.isFinite(value);
}

function validatePoseAdmission(
  pose: IAutoMoviePose,
  skeletonId: string,
  bonesByName: ReadonlyMap<AutoMovieHumanoidBone, IAutoMovieBone>,
): string | null {
  if (pose.skeleton !== skeletonId)
    return `pose targets skeleton "${pose.skeleton}", expected "${skeletonId}"`;
  if (pose.root !== null) {
    const t = pose.root.translation;
    const r = pose.root.rotation;
    const s = pose.root.scale;
    if (
      !Number.isFinite(t.x) ||
      !Number.isFinite(t.y) ||
      !Number.isFinite(t.z) ||
      !Number.isFinite(r.x) ||
      !Number.isFinite(r.y) ||
      !Number.isFinite(r.z) ||
      !Number.isFinite(r.w) ||
      !Number.isFinite(s.x) ||
      !Number.isFinite(s.y) ||
      !Number.isFinite(s.z)
    )
      return "pose root contains non-finite transform components";
    const norm: number = Math.hypot(r.x, r.y, r.z, r.w);
    if (norm < 1e-6) return "pose root rotation has zero norm";
  }
  const seen: Set<AutoMovieHumanoidBone> = new Set();
  for (const joint of pose.joints) {
    const bone: IAutoMovieBone | undefined = bonesByName.get(joint.bone);
    if (bone === undefined)
      return `pose references unknown bone "${joint.bone}"`;
    if (seen.has(joint.bone)) return `pose duplicates joint "${joint.bone}"`;
    seen.add(joint.bone);
    if (
      !isFiniteNumber(joint.flexion) ||
      !isFiniteNumber(joint.abduction) ||
      !isFiniteNumber(joint.twist)
    )
      return `pose joint "${joint.bone}" has non-finite angle`;
    const rom = bone.constraint;
    if (rom !== null) {
      if (
        joint.flexion !== null &&
        rom.flexion !== null &&
        (joint.flexion < rom.flexion.min - 1e-6 ||
          joint.flexion > rom.flexion.max + 1e-6)
      )
        return `joint "${joint.bone}" flexion ${joint.flexion} is outside [${rom.flexion.min}, ${rom.flexion.max}]`;
      if (
        joint.abduction !== null &&
        rom.abduction !== null &&
        (joint.abduction < rom.abduction.min - 1e-6 ||
          joint.abduction > rom.abduction.max + 1e-6)
      )
        return `joint "${joint.bone}" abduction ${joint.abduction} is outside [${rom.abduction.min}, ${rom.abduction.max}]`;
      if (
        joint.twist !== null &&
        rom.twist !== null &&
        (joint.twist < rom.twist.min - 1e-6 ||
          joint.twist > rom.twist.max + 1e-6)
      )
        return `joint "${joint.bone}" twist ${joint.twist} is outside [${rom.twist.min}, ${rom.twist.max}]`;
    }
  }
  return null;
}

function rotatePoint(q: IAutoMovieQuaternion, p: IAutoMovieVector3): IAutoMovieVector3 {
  const tx: number = 2 * (q.y * p.z - q.z * p.y);
  const ty: number = 2 * (q.z * p.x - q.x * p.z);
  const tz: number = 2 * (q.x * p.y - q.y * p.x);
  return {
    x: p.x + q.w * tx + (q.y * tz - q.z * ty),
    y: p.y + q.w * ty + (q.z * tx - q.x * tz),
    z: p.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

function mulQuat(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): IAutoMovieQuaternion {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

function invQuat(q: IAutoMovieQuaternion): IAutoMovieQuaternion {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}
