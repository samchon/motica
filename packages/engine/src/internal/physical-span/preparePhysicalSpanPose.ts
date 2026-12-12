import type {
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieSamplePhysicalTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalBalanceTypes } from "../../physics/AutoMovieEnginePhysicalBalanceTypes";
import type { AutoMovieEnginePhysics } from "../../physics/AutoMovieEnginePhysics";
import { preparePhysicalAuthoredCenter } from "../physical-ownership/preparePhysicalAuthoredCenter";
import { add } from "../vectors/vector3";
import type { IPhysicalSpanPoseOrderedJoint } from "./IPhysicalSpanPoseOrderedJoint";
import { PHYSICAL_SPAN_POSE_ITERATIONS } from "./PHYSICAL_SPAN_POSE_ITERATIONS";
import { PHYSICAL_SPAN_POSE_TOLERANCE } from "./PHYSICAL_SPAN_POSE_TOLERANCE";
import { orderPhysicalSpanPoseJoints } from "./orderPhysicalSpanPoseJoints";
import { posesPhysicalSpanPoseOf } from "./posesPhysicalSpanPoseOf";
import { preparePhysicalSpanPoseLimbs } from "./preparePhysicalSpanPoseLimbs";
import { preparePhysicalSwingReferencePose } from "./preparePhysicalSwingReferencePose";

export function preparePhysicalSpanPose(
  body: IAutoMoviePhysicalSimulationInput.IBody,
): (
  goals: Readonly<Record<string, IAutoMovieSamplePhysicalTarget.IResult>>,
  sample: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample,
) => IAutoMovieResult<Record<string, IAutoMovieSamplePhysicalTarget.IResult>, IAutoMoviePhysicalSimulationError> {
  const center: ReturnType<
    typeof AutoMovieEnginePhysics.preparePhysicalAuthoredCenter
  > = preparePhysicalAuthoredCenter(body.profile);
  const joints: readonly IPhysicalSpanPoseOrderedJoint[] = orderPhysicalSpanPoseJoints(
    body.profile.joints,
  );
  const limbs = preparePhysicalSpanPoseLimbs(body).map((limb) => ({
    ...limb,
    fit: preparePhysicalSwingReferencePose({
      profile: body.profile,
      chain: limb.limb.chain,
      ...(limb.limb.localPoint ? { localPoint: limb.limb.localPoint } : {}),
      iterations: PHYSICAL_SPAN_POSE_ITERATIONS,
      tolerance: PHYSICAL_SPAN_POSE_TOLERANCE,
    }),
  }));
  return (
    goals: Readonly<Record<string, IAutoMovieSamplePhysicalTarget.IResult>>,
    sample: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample,
  ): IAutoMovieResult<Record<string, IAutoMovieSamplePhysicalTarget.IResult>, IAutoMoviePhysicalSimulationError> => {
    const authored = center(goals);
    const shift: IAutoMovieVector3 = {
      x: sample.center.x - authored.center.x,
      y: 0,
      z: sample.center.z - authored.center.z,
    };
    const rate: IAutoMovieVector3 = {
      x: sample.centerVelocity.x - authored.velocity.x,
      y: 0,
      z: sample.centerVelocity.z - authored.velocity.z,
    };
    const out: Record<string, IAutoMovieSamplePhysicalTarget.IResult> =
      Object.create(null);
    const warnings: IAutoMoviePhysicalSimulationError[] = [];
    for (const [bone, goal] of Object.entries(goals))
      out[bone] = {
        pose: {
          position: add(goal.pose.position, shift),
          rotation: goal.pose.rotation,
        },
        velocity: add(goal.velocity, rate),
        angularVelocity: goal.angularVelocity,
      };

    // Every segment below the root composed from its parent's pose by its
    // authored joint rotation, so each joint's anchors meet as the profile
    // places them, whatever the authored poses leave between them.
    const authoredPoses: Record<string, IAutoMovieRigidTransform> =
      posesPhysicalSpanPoseOf(goals);
    const composed: boolean[] = [];
    for (const [at, { joint, parent, compose }] of joints.entries()) {
      const carrying: boolean =
        parent < 0 ? goals[joint.parent] !== undefined : composed[parent]!;
      composed[at] =
        carrying &&
        authoredPoses[joint.parent] !== undefined &&
        authoredPoses[joint.child] !== undefined;
      if (!composed[at]) continue;
      const pose: IAutoMovieRigidTransform =
        compose({
          base: out[joint.parent]!.pose,
          actual: authoredPoses,
          fit: authoredPoses,
          share: 0,
        })[0]!;
      out[joint.child] = { ...out[joint.child]!, pose };
    }
    for (const { limb, joint, endpoint, fit } of limbs) {
      const place: IAutoMovieVector3 | undefined = Object.hasOwn(
        sample.feet,
        limb.bone,
      )
        ? sample.feet[limb.bone]
        : undefined;
      if (!place || !joint || !out[joint.parent]) continue;
      const fitted = fit({
        base: out[joint.parent]!.pose,
        seed: posesPhysicalSpanPoseOf(out),
        authored: authoredPoses,
        goal: {
          x: place.x,
          y: endpoint(goals[limb.bone]!.pose).y,
          z: place.z,
        },
        rotation: goals[limb.bone]!.pose.rotation,
      });
      warnings.push(...(fitted.warnings ?? []));
      for (const [bone, pose] of Object.entries(fitted.value?.targets ?? {}))
        out[bone] = {
          pose,
          velocity: goals[bone]?.velocity ?? { x: 0, y: 0, z: 0 },
          angularVelocity: goals[bone]?.angularVelocity ?? {
            x: 0,
            y: 0,
            z: 0,
          },
        };
      if (!fitted.success) return { ...fitted, value: out, warnings };
    }
    return { success: true, value: out, ...(warnings.length === 0 ? {} : { warnings }) };
  };
}
