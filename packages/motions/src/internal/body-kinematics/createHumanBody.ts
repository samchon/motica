import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineSkeletonPose,
} from "@automovie/engine";
import type {
  AutoMovieHumanSex,
  IAutoMovieBone,
  IAutoMovieHumanBodyAnthropometry,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMoviePhysicalProfile,
  IAutoMovieResult,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import {
  humanColliderPlacementSided,
} from "../collider-placement/humanColliderPlacementSided";
import { humanLimbReads } from "../limb-chain-placement/humanLimbReads";
import { STAND_RELAXED } from "../locomotion/STAND_RELAXED";
import { build as autoMovieMotionHumanAuditTangleModelBuild } from "./auto-movie-motion-human-audit-tangle-model/build";
import type { CreateHumanBody } from "./create-human-body/CreateHumanBody";
import type {
  CreateHumanBodySolved,
} from "./create-human-body/CreateHumanBodySolved";
import { ORIGIN_POSTURE } from "./create-human-body/ORIGIN_POSTURE";
import { REST_COLUMN } from "./create-human-body/REST_COLUMN";
import { UNHUNG } from "./create-human-body/UNHUNG";
import { UNTANGLED } from "./create-human-body/UNTANGLED";
import { UNTURNED } from "./create-human-body/UNTURNED";
import { humanSettledJoints } from "./humanSettledJoints";
import { prepareBendFloorThumb } from "./prepareBendFloorThumb";
import { prepareHumanBodyChains } from "./prepareHumanBodyChains";
import { standRelaxedSolve } from "./standRelaxedSolve";
import { standUprightAlign } from "./standUprightAlign";

/** Prepare the body's rig and solve the properties the motion laws share. */
export function createHumanBody(
  skeleton: IAutoMovieSkeleton,
  profile: IAutoMoviePhysicalProfile,
  anthropometry?: IAutoMovieHumanBodyAnthropometry,
  sex?: AutoMovieHumanSex,
): IAutoMovieResult<IAutoMovieMotionHumanBody, IAutoMovieMotionError, null> {
  // Each bone's record and rest joint, at the bone's own index, which is
  // read off its name once.
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const rest: (IAutoMovieVector3 | undefined)[] = [];
  const bones: (IAutoMovieBone | undefined)[] = [];
  for (const bone of skeleton.bones) {
    const index: number = AutoMovieEngineBoneIndex[bone.bone];
    const above: IAutoMovieVector3 =
      bone.parent === null
        ? origin
        : rest[AutoMovieEngineBoneIndex[bone.parent]]!;
    rest[index] = {
      x: above.x + bone.rest.translation.x,
      y: above.y + bone.rest.translation.y,
      z: above.z + bone.rest.translation.z,
    };
    bones[index] = bone;
  }
  const {
    measure,
    surfaces,
  }: Pick<IAutoMovieMotionHumanBody, CreateHumanBody> =
    AutoMovieEngineKinematics.measureAutoMovieHumanoidBodyWithSurfaces(
      skeleton,
      profile,
    );
  const topology: IAutoMovieMotionHumanBody["topology"] =
    AutoMovieEngineKinematics.indexSkeletonTopology(skeleton);
  const poseResolution: IAutoMovieMotionHumanBody["poseResolution"] =
    AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
      skeleton,
      AutoMovieEngineHumanoidJointAxes,
      AutoMovieEngineHumanoidRestFrame,
      topology,
    );
  const chains: IAutoMovieMotionHumanBody["chains"] = prepareHumanBodyChains(
    skeleton,
    poseResolution,
  );
  const massModel: IAutoMovieMotionHumanBody["massModel"] =
    AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassFromRig(
      poseResolution,
      profile,
    );

  // The colliders at rest, mirrored left from right once here, and the bones
  // they ride, read off the rig, its rest joints and the profile alone.
  const hulled: IAutoMoviePhysicalProfile =
    AutoMovieEnginePhysics.attachPhysicalProfileHulls(profile);
  const colliders: IAutoMovieMotionHumanBody["colliders"] =
    humanColliderPlacementSided({ skeleton, profile: hulled, rest });
  const colliderBones: IAutoMovieMotionHumanBody["colliderBones"] =
    poseResolution.prepareBones(colliders.bones);
  const projection: IAutoMovieMotionHumanBody["projection"] =
    AutoMovieEngineKinematics.prepareClampPose(skeleton);
  const settled: IAutoMovieMotionHumanBody["settled"] =
    humanSettledJoints(skeleton);
  const reads: IAutoMovieMotionHumanBody["reads"] = humanLimbReads(
    skeleton,
    poseResolution,
    chains,
  );
  function record({
    upright,
    relaxed,
    tangle,
    hanging,
    flatThumb,
  }: Pick<
    IAutoMovieMotionHumanBody,
    CreateHumanBodySolved
  >): IAutoMovieMotionHumanBody {
    return {
      skeleton,
      profile: hulled,
      ...(sex === undefined ? {} : { sex }),
      measure:
        anthropometry === undefined
          ? measure
          : { ...measure, handBreadth: anthropometry.handBreadth },
      surfaces,
      topology,
      poseResolution,
      chains,

      // The rig's ROM projection is a constant of the body like its FK
      // prerequisites: one pose clamp on this rig, read by every consumer.
      projection,
      settled,

      // What each limb's fit reads of a pose is a value of the rig too.
      reads,
      tangle,
      colliderBones,
      colliders,
      massModel,
      upright,
      relaxed,
      rest,
      bones,
      hanging,
      flatThumb,
    };
  }

  // The body's solved properties, each solved here once on the record of the
  // ones before it: the unloaded hanging arms on the rig's own rest, then the
  // quiet stance's alignment on the rig's rest column, the relaxed hanging
  // arms on the aligned stance, the tangle model on the solved stance, and
  // each flat hand's thumb twist. No solve reads what is solved after it.
  const unsolved: Pick<IAutoMovieMotionHumanBody, CreateHumanBodySolved> = {
    upright: REST_COLUMN,
    relaxed: STAND_RELAXED,
    tangle: UNTANGLED,
    hanging: UNHUNG,
    flatThumb: UNTURNED,
  };
  const unhung: IAutoMovieMotionHumanBody = record(unsolved);
  const hanging: IAutoMovieMotionHumanBody["hanging"] = {
    left: AutoMovieMotionHumanBend.hanging(unhung, "left"),
    right: AutoMovieMotionHumanBend.hanging(unhung, "right"),
  };
  const upright: IAutoMovieMotionHumanBody["upright"] = standUprightAlign(
    record({ ...unsolved, hanging }),
  );
  const hung: ReturnType<typeof standRelaxedSolve> = standRelaxedSolve(
    record({ ...unsolved, hanging, upright }),
  );
  if (!hung.success) return hung;
  const relaxed: IAutoMovieMotionHumanBody["relaxed"] = hung.value;
  const tangle: IAutoMovieMotionHumanBody["tangle"] =
    autoMovieMotionHumanAuditTangleModelBuild(
      record({ ...unsolved, hanging, upright, relaxed }),
    );
  const thumbless: IAutoMovieMotionHumanBody = record({
    ...unsolved,
    hanging,
    upright,
    relaxed,
    tangle,
  });
  const flatThumb: IAutoMovieMotionHumanBody["flatThumb"] = {
    left: prepareBendFloorThumb(thumbless, "left")(ORIGIN_POSTURE),
    right: prepareBendFloorThumb(thumbless, "right")(ORIGIN_POSTURE),
  };
  return { ...hung, value: record({ upright, relaxed, tangle, hanging, flatThumb }) };
}
