import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieJointAxes,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieSwingTwistResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IJointComposer } from "../kinematics/joint-rotation/IJointComposer";
import { indexResolvedBones } from "../kinematics/indexResolvedBones";
import { prepareJointToQuaternion } from "../pose-resolution/prepareJointToQuaternion";
import {
  identity,
  multiply,
  normalize,
  prepareSlerp,
} from "../rotation/quaternion";
import type { IHelperLocal } from "./IHelperLocal";
import type { IHelperTwistSwingTurn } from "./IHelperTwistSwingTurn";
import { helperTurnsBySwing } from "./helperTurnsBySwing";
import { prepareHelperTwistSwingTurns } from "./prepareHelperTwistSwingTurns";

/**
 * Prepare the posed local frames of a skeleton's helpers from a pose's helper
 * articulation.
 *
 * A helper's local rotation is its rest rotation times its clinical angles
 * composed on its axes, as a humanoid bone's is, its local translation is its
 * rest translation plus the pose's slide, and its scale is the pose's, one
 * where the pose gives none. A helper with `twistSwing` instead turns by its
 * shares of its source's swing and twist (`IAutoMovieHelperTwistSwing`): the
 * source's articulation from its rest, `rest^-1 * posed` of its local
 * rotations, splits into a swing and a twist about the source's twist axis
 * (`prepareSplitSwingTwist`), each is raised to its share along its arc, and
 * the swing after the twist, conjugated from the source's rest frame into the
 * helper parent's, turns the helper's rest rotation. A helper the pose does
 * not list rests; a twist-swing helper rests without posed bones. The pose is
 * read as given: gaze, expression joints, follow, drivers and the clamp are
 * resolved on it before.
 *
 * @param helpers The skeleton's helpers, parents before children.
 * @param rest The skeleton's rest bones; needed when a helper has
 *   `twistSwing`.
 * @param jointAxes Clinical axes of the twist-swing sources, as
 *   `AutoMovieEngineKinematics.skeletonJointAxes` merges them; a source
 *   without an entry uses the default axes.
 * @returns The reader of a pose and its resolved bones, listing one local
 *   frame per helper in `helpers` order, in records reused across calls.
 */
export function prepareHelperLocals(
  helpers: readonly IAutoMovieHelperBone[],
  rest?: readonly IAutoMovieResolvedBone[],
  jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
): (
  pose: Pick<IAutoMoviePose, "helpers">,
  posed?: readonly IAutoMovieResolvedBone[],
) => readonly IHelperLocal[] {
  const slots: Map<AutoMovieSkinHelperBone, number> = new Map(
    helpers.map((helper: IAutoMovieHelperBone, index: number): [
      AutoMovieSkinHelperBone,
      number,
    ] => [helper.bone, index]),
  );
  const compose: IJointComposer[] = helpers.map(
    (helper: IAutoMovieHelperBone): IJointComposer =>
      prepareJointToQuaternion(helper.axes),
  );
  const turns: IHelperTwistSwingTurn[] = prepareHelperTwistSwingTurns(
    helpers,
    rest,
    jointAxes,
  );
  const output: IHelperLocal[] = helpers.map(
    (helper: IAutoMovieHelperBone): IHelperLocal => ({
      translation: { ...helper.rest.translation },
      rotation: helper.rest.rotation,
      scale: { x: 1, y: 1, z: 1 },
    }),
  );
  return (
    pose: Pick<IAutoMoviePose, "helpers">,
    posed?: readonly IAutoMovieResolvedBone[],
  ): readonly IHelperLocal[] => {
    for (let i: number = 0; i < helpers.length; ++i) {
      const helperRest: IAutoMovieTransform = helpers[i]!.rest;
      const local: IHelperLocal = output[i]!;
      local.rotation = helperRest.rotation;
      local.translation.x = helperRest.translation.x;
      local.translation.y = helperRest.translation.y;
      local.translation.z = helperRest.translation.z;
      local.scale.x = 1;
      local.scale.y = 1;
      local.scale.z = 1;
    }
    for (const helper of pose.helpers ?? []) {
      const slot: number | undefined = slots.get(helper.bone);
      if (slot === undefined) continue;
      const local: IHelperLocal = output[slot]!;
      if (!helperTurnsBySwing(helpers[slot]!) && !isUnturned(helper))
        local.rotation = multiply(
          helpers[slot]!.rest.rotation,
          compose[slot]!(helper),
        );
      const slide: IAutoMovieVector3 | null | undefined = helper.translation;
      if (slide !== undefined && slide !== null) {
        local.translation.x += slide.x;
        local.translation.y += slide.y;
        local.translation.z += slide.z;
      }
      const scale: IAutoMovieVector3 | null | undefined = helper.scale;
      if (scale !== undefined && scale !== null) {
        local.scale.x = scale.x;
        local.scale.y = scale.y;
        local.scale.z = scale.z;
      }
    }
    if (posed !== undefined && turns.length !== 0) {
      const bones: IAutoMovieResolvedBones = indexResolvedBones(posed);
      for (const turn of turns) {
        const source: IAutoMovieResolvedBone | undefined = bones[turn.source];
        if (source === undefined)
          throw new Error(
            `helper "${helpers[turn.slot]!.bone}" turns by "${helpers[turn.slot]!.twistSwing!.source}", which the posed bones lack`,
          );
        const parts: IAutoMovieSwingTwistResult = turn.split(
          normalize(multiply(turn.restInverse, source.localRotation)),
        );
        const share: IAutoMovieQuaternion = multiply(
          prepareSlerp(identity(), parts.swing)(turn.swing),
          prepareSlerp(identity(), parts.twist)(turn.twist),
        );
        output[turn.slot]!.rotation = normalize(
          multiply(
            multiply(multiply(turn.conjugate, share), turn.conjugateInverse),
            helpers[turn.slot]!.rest.rotation,
          ),
        );
      }
    }
    return output;
  };
}

function isUnturned(pose: IAutoMovieHelperPose): boolean {
  return (
    (pose.flexion ?? 0) === 0 &&
    (pose.abduction ?? 0) === 0 &&
    (pose.twist ?? 0) === 0
  );
}
