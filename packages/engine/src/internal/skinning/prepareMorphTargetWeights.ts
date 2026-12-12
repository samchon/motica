import type {
  AutoMovieClinicalAxis,
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  IAutoMovieHelperPose,
  IAutoMovieJointPose,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMorphTargetDriverFactor,
  IAutoMoviePose,
} from "@automovie/interface";

import { prepareEvaluateDrivenCurve } from "../scene-graph/resolve/prepareEvaluateDrivenCurve";
import { BONE_COUNT } from "../skeleton-bones/BONE_COUNT";
import { BONE_INDEX } from "../skeleton-bones/BONE_INDEX";

/**
 * Prepare pose-driven morph target weights, one per target.
 *
 * A driver reads its joint's pose angle, a humanoid bone's from `joints` or a
 * helper's from `helpers`, so a corrective takes the same weight whether a
 * pose, a gaze or an expression channel turned the joint, once those are
 * resolved on the pose.
 */
export function prepareMorphTargetWeights(
  targets: readonly Pick<IAutoMovieMeshMorphTarget, "name" | "driver">[],
): (pose: IAutoMoviePose) => (number | undefined)[] {
  // Humanoid bones read by their index; helpers by a slot past the bones.
  const helperSlots: Map<AutoMovieSkinHelperBone, number> = new Map();
  function slotOf(joint: AutoMovieSkinJoint): number {
    const bone: number | undefined = BONE_INDEX[joint as AutoMovieHumanoidBone];
    if (bone !== undefined) return bone;
    const helper: AutoMovieSkinHelperBone = joint as AutoMovieSkinHelperBone;
    let slot: number | undefined = helperSlots.get(helper);
    if (slot === undefined) {
      slot = BONE_COUNT + helperSlots.size;
      helperSlots.set(helper, slot);
    }
    return slot;
  }
  type Angles = Pick<IAutoMovieJointPose, AutoMovieClinicalAxis>;
  const weights: ((angles: readonly (Angles | undefined)[]) => number | undefined)[] =
    targets.map(
      ({
        driver,
      }: Pick<IAutoMovieMeshMorphTarget, "name" | "driver">): ((
        angles: readonly (Angles | undefined)[],
      ) => number | undefined) => {
        if (driver === undefined || driver === null)
          return (): undefined => undefined;
        const slot: number = slotOf(driver.bone);
        const primaryAxis: AutoMovieClinicalAxis = driver.axis;
        const primaryWeight: (angle: number) => number =
          prepareEvaluateDrivenCurve(driver.curve);
        const extraFactors: readonly {
          slot: number;
          axis: AutoMovieClinicalAxis;
          evaluate: (angle: number) => number;
        }[] = (driver.factors ?? []).map(
          (
            factor: IAutoMovieMorphTargetDriverFactor,
          ): {
            slot: number;
            axis: AutoMovieClinicalAxis;
            evaluate: (angle: number) => number;
          } => ({
            slot: slotOf(factor.bone),
            axis: factor.axis,
            evaluate: prepareEvaluateDrivenCurve(factor.curve),
          }),
        );
        if (extraFactors.length === 0)
          return (angles: readonly (Angles | undefined)[]): number =>
            primaryWeight(angles[slot]?.[primaryAxis] ?? 0);
        return (angles: readonly (Angles | undefined)[]): number => {
          let product: number = primaryWeight(angles[slot]?.[primaryAxis] ?? 0);
          if (product === 0) return 0;
          for (let i: number = 0; i < extraFactors.length; ++i) {
            const factor = extraFactors[i]!;
            product *= factor.evaluate(angles[factor.slot]?.[factor.axis] ?? 0);
            if (product === 0) return 0;
          }
          return product;
        };
      },
    );
  const scratch: (Angles | undefined)[] = new Array<Angles | undefined>(
    BONE_COUNT + helperSlots.size,
  ).fill(undefined);
  return (pose: IAutoMoviePose): (number | undefined)[] => {
    scratch.fill(undefined);
    for (let i: number = 0; i < pose.joints.length; ++i) {
      const joint: IAutoMovieJointPose = pose.joints[i]!;
      scratch[BONE_INDEX[joint.bone]] = joint;
    }
    if (helperSlots.size !== 0)
      for (const helper of pose.helpers ?? []) {
        const slot: number | undefined = helperSlots.get(helper.bone);
        if (slot !== undefined) scratch[slot] = helper satisfies IAutoMovieHelperPose;
      }
    const result: (number | undefined)[] = new Array<number | undefined>(
      weights.length,
    );
    for (let i: number = 0; i < weights.length; ++i)
      result[i] = weights[i]!(scratch);
    return result;
  };
}
