import type {
  AutoMovieHumanoidBone,
  IAutoMovieHelperBone,
  IAutoMovieHelperTwistSwing,
  IAutoMovieJointAxes,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { DEFAULT_JOINT_AXES } from "../kinematics/joint-axes/DEFAULT_JOINT_AXES";
import { normalizeClinicalJointAxes } from "../kinematics/joint-axes/normalizeClinicalJointAxes";
import { indexResolvedBones } from "../kinematics/indexResolvedBones";
import { prepareSplitSwingTwist } from "../rotation/prepareSplitSwingTwist";
import { inverse, multiply, normalize } from "../rotation/quaternion";
import { BONE_INDEX } from "../skeleton-bones/BONE_INDEX";
import type { IHelperTwistSwingTurn } from "./IHelperTwistSwingTurn";
import { helperTurnsBySwing } from "./helperTurnsBySwing";

/**
 * Prepare the turns of a skeleton's twist-swing helpers from its rest bones.
 *
 * Each turn keeps its source's rest local rotation to read the source's
 * articulation, the split about the source's twist axis, and the source's rest
 * frame in the helper parent's rest frame, which carries a turn in the
 * source's rest axes into the parent's.
 *
 * @param helpers The skeleton's helpers, parents before children.
 * @param rest The skeleton's rest bones.
 * @param jointAxes Clinical axes of the sources; the default where absent.
 * @returns One turn per twist-swing helper in `helpers` order; none without
 *   twist-swing helpers.
 */
export function prepareHelperTwistSwingTurns(
  helpers: readonly IAutoMovieHelperBone[],
  rest: readonly IAutoMovieResolvedBone[] | undefined,
  jointAxes:
    | Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>
    | undefined,
): IHelperTwistSwingTurn[] {
  if (!helpers.some(helperTurnsBySwing)) return [];
  if (rest === undefined)
    throw new Error(
      "helpers that turn by twistSwing need the skeleton's rest bones",
    );
  const bones: IAutoMovieResolvedBones = indexResolvedBones(rest);
  // Each helper's rest world rotation, parents first.
  const worlds: Map<string, IAutoMovieQuaternion> = new Map();
  function worldOf(name: string): IAutoMovieQuaternion {
    const helper: IAutoMovieQuaternion | undefined = worlds.get(name);
    if (helper !== undefined) return helper;
    const bone: IAutoMovieResolvedBone | undefined =
      bones[BONE_INDEX[name as AutoMovieHumanoidBone]];
    if (bone === undefined)
      throw new Error(`helper parent "${name}" is missing from the rest bones`);
    return bone.worldRotation;
  }
  const turns: IHelperTwistSwingTurn[] = [];
  helpers.forEach((helper: IAutoMovieHelperBone, slot: number): void => {
    const parentWorld: IAutoMovieQuaternion = worldOf(helper.parent);
    worlds.set(helper.bone, multiply(parentWorld, helper.rest.rotation));
    const twistSwing: IAutoMovieHelperTwistSwing | null | undefined =
      helper.twistSwing;
    if (twistSwing === undefined || twistSwing === null) return;
    const source: number = BONE_INDEX[twistSwing.source];
    const sourceRest: IAutoMovieResolvedBone | undefined = bones[source];
    if (sourceRest === undefined)
      throw new Error(
        `twist-swing source "${twistSwing.source}" is missing from the rest bones`,
      );
    const conjugate: IAutoMovieQuaternion = normalize(
      multiply(inverse(parentWorld), sourceRest.worldRotation),
    );
    turns.push({
      slot,
      source,
      restInverse: inverse(sourceRest.localRotation),
      split: prepareSplitSwingTwist(
        normalizeClinicalJointAxes(
          jointAxes?.[twistSwing.source] ?? DEFAULT_JOINT_AXES,
          "twist-swing source axes",
        ).twist,
      ),
      conjugate,
      conjugateInverse: inverse(conjugate),
      twist: twistSwing.twist,
      swing: twistSwing.swing,
    });
  });
  return turns;
}
