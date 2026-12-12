import {
  AutoMovieEngineDefaultJointAxes,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineKinematics,
  AutoMovieEngineSwingTwistRange,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieJointAxes,
  IAutoMovieJointConstraint,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import type { HumanClinicalAxis } from "../../body-kinematics/HumanClinicalAxis";
import { readHumanBone } from "../../body-kinematics/readHumanBone";
import type { IHumanArmChart } from "../../arm-placement/IHumanArmChart";
import type { IHumanArmPlanningSetup } from "../../arm-placement/IHumanArmPlanningSetup";
import { prepareHumanArmChart } from "../../arm-placement/prepareHumanArmChart";

/**
 * An arm's setup.
 * Parameter body: The body.
 * Parameter side: The arm.
 * Returns: The setup.
 */
export function prepareHumanArmSetup(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): IAutoMovieMotionHumanArmGeometry.ISetup {
  const bones: IAutoMovieMotionHumanArmGeometry.ISetup["bones"] = {
    upper: `${side}UpperArm`,
    lower: `${side}LowerArm`,
    hand: `${side}Hand`,
  };
  const axes: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>> =
    AutoMovieEngineKinematics.skeletonJointAxes(
      body.skeleton,
      AutoMovieEngineHumanoidJointAxes,
    );
  const lowerBone: IAutoMovieBone = readHumanBone(body, bones.lower)!;
  const lower: IAutoMovieJointConstraint | null =
    AutoMovieEngineKinematics.getConstraint(
      bones.lower,
      lowerBone.constraint ?? null,
    );
  const handBone: IAutoMovieBone = readHumanBone(body, bones.hand)!;
  const hand: IAutoMovieJointConstraint | null =
    AutoMovieEngineKinematics.getConstraint(
      bones.hand,
      handBone.constraint ?? null,
    );
  function has(
    c: IAutoMovieJointConstraint | null,
    key: HumanClinicalAxis,
  ): boolean {
    return c === null || c[key] !== null;
  }
  function base(bone: AutoMovieHumanoidBone): IAutoMovieJointAxes {
    return AutoMovieEngineKinematics.normalizeJointAxes(
      axes[bone] ?? AutoMovieEngineDefaultJointAxes,
      `arm axes: ${bone}`,
    );
  }
  const upperBase: IAutoMovieJointAxes = base(bones.upper);
  const lowerBase: IAutoMovieJointAxes = base(bones.lower);
  const handBase: IAutoMovieJointAxes = base(bones.hand);
  const upperBone: IAutoMovieBone = readHumanBone(body, bones.upper)!;
  const upperConstraint: IAutoMovieJointConstraint =
    AutoMovieEngineKinematics.getConstraint(
      bones.upper,
      upperBone.constraint ?? null,
    )!;
  const setup: IAutoMovieMotionHumanArmGeometry.ISetup = {
    body,
    bones,
    constraint: {
      upper: upperConstraint,
      lower,
      hand,
    },
    joint: AutoMovieEngineSwingTwistRange.prepare(
      bones.upper,
      AutoMovieEngineSwingTwistRange.fromAxes(
        bones.upper,
        axes[bones.upper],
      )!,
      upperConstraint,
    ),
    axes,
    rest: {
      upper: upperBone.rest,
      lower: lowerBone.rest,
      hand: handBone.rest,
    },
    free: [
      true,
      true,
      true,
      has(lower, "flexion"),
      has(lower, "abduction"),
      has(lower, "twist"),
      has(hand, "flexion"),
      has(hand, "abduction"),
      has(hand, "twist"),
    ],
    clamp: AutoMovieEngineKinematics.prepareClampJointToSkeleton(
      body.skeleton,
      axes,
    ),
    basis: (
      bone: AutoMovieHumanoidBone,
      path: string,
    ): IAutoMovieJointAxes => {
      return bone === bones.upper
        ? upperBase
        : bone === bones.lower
          ? lowerBase
          : bone === bones.hand
            ? handBase
            : AutoMovieEngineKinematics.normalizeJointAxes(
                axes[bone] ?? AutoMovieEngineDefaultJointAxes,
                path,
              );
    },
  };
  let chart: IHumanArmChart | undefined;
  const prepared: IHumanArmPlanningSetup = {
    ...setup,
    planningChart(): IHumanArmChart {
      chart ??= prepareHumanArmChart(setup);
      return chart;
    },
  };
  return prepared;
}
