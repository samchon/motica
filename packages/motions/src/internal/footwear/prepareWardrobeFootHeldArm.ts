import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanBody,
  IAutoMoviePose,
} from "@automovie/interface";

import { prepareDecodeHumanArm } from "../arm-placement/prepareDecodeHumanArm";
import { prepareEncodeHumanArm } from "../arm-placement/prepareEncodeHumanArm";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { preparePlaceHumanArm } from "../arm-placement/preparePlaceHumanArm";
import { flip as humanArmMirrorFlip } from "../arm-trajectory/human-arm-mirror/flip";
import { turn as humanArmMirrorTurn } from "../arm-trajectory/human-arm-mirror/turn";
import type { IProblem as IHumanArmTrajectoryProblem } from "../arm-trajectory/human-arm-trajectory/IProblem";
import type { IHumanArmBase } from "../arm-trajectory/kinematics/IHumanArmBase";
import { mirrorHumanArmTrajectory } from "../arm-trajectory/mirrorHumanArmTrajectory";
import {
  prepareHumanArmTrajectoryContactCircle,
} from "../arm-trajectory/prepareHumanArmTrajectoryContactCircle";
import {
  prepareHumanArmTrajectoryContext,
} from "../arm-trajectory/prepareHumanArmTrajectoryContext";
import { prepareReadHumanLimbSeed } from "../body-kinematics/prepareReadHumanLimbSeed";
import type { IWardrobeFootHeldArm } from "./prepare-wardrobe-foot-held-arm/IWardrobeFootHeldArm";

/**
 * Choose a material-valid hold on the fixed body's native elbow circle.
 * The candidate validity callback applies the same chair and shell geometry
 * before the trajectory solver runs, as in MoveIt2's `setFromIK` callback.
 * @see https://github.com/moveit/moveit2/blob/7c7fcaefc/moveit_core/robot_state/src/robot_state.cpp#L1612-L1628
 */
export function prepareWardrobeFootHeldArm(
  body: IAutoMovieMotionHumanBody,
  hand: AutoMovieHumanSide,
): (
  pose: IAutoMoviePose,
  goal: IAutoMovieHumanLimbGoal,
  previous?: IAutoMovieMotionHumanArmClearance.IArm,
  accept?: (pose: IAutoMoviePose) => boolean,
) => IWardrobeFootHeldArm | undefined {
  const left: boolean = hand === "left";
  const angles = prepareHumanArmAnglesAngles(hand);
  const context = prepareHumanArmTrajectoryContext(body, ["right"]);
  const readSeed = prepareReadHumanLimbSeed(body, `${hand}Arm`);
  const arm: readonly AutoMovieHumanoidBone[] = [
    `${hand}UpperArm`,
    `${hand}LowerArm`,
    `${hand}Hand`,
  ];
  return (pose, goal, previous, accept) => {
    if (
      goal.contact === undefined ||
      goal.rotation === undefined ||
      goal.freedom === undefined
    )
      return undefined;
    const base: IHumanArmBase = {
      pose,
      others: [],
      ...(goal.clearExternal === undefined ? {} : { externals: goal.clearExternal }),
    };
    const rest = angles(pose);
    const site = {
      point: AutoMovieEngineVector3.add(
        goal.point,
        AutoMovieEngineQuaternion.rotateVector(goal.rotation, goal.contact),
      ),
      contact: goal.contact,
      rotation: goal.rotation,
      freedom: goal.freedom,
      disc: 0,
    };
    const problem: IHumanArmTrajectoryProblem = {
      body,
      times: [0, 1, 2],
      bases: [base, base, base],
      arms: [{ side: hand, rest, sites: [undefined, site, undefined] }],
      ratio: () => 1,
    };
    const c = context({
      ...(left ? mirrorHumanArmTrajectory(problem) : problem),
      still: true,
    });
    const setup = c.setups[0]!;
    const initial = c.rest[0]!;
    const reference = previous === undefined
      ? initial
      : prepareEncodeHumanArm(setup)(previous);
    const decode = prepareDecodeHumanArm(setup);
    const retained = pose.joints.filter(({ bone }) => !arm.includes(bone));
    function write(angles: IAutoMovieMotionHumanArmClearance.IArm): IAutoMoviePose {
      return {
        ...pose,
        joints: [
          ...retained,
          ...[angles.upper, angles.lower, angles.hand].map(
            ([flexion, abduction, twist], index) => ({
              bone: arm[index]!, flexion, abduction, twist,
            }),
          ),
        ],
      };
    }
    const circle = prepareHumanArmTrajectoryContactCircle(
      c,
      0,
      1,
      undefined,
      accept === undefined ? undefined : (q) => accept(write(decode(q))),
    );
    const nearby = circle(reference);
    const rivals = nearby.length === 0 && reference !== initial
      ? circle(initial)
      : nearby;
    let chosen: number[] | undefined;
    let closest: number = Infinity;
    for (const rival of rivals) {
      const cost: number = rival.reduce(
        (sum, value, index) => sum + (value - reference[index]!) ** 2,
        0,
      );
      if (cost < closest) {
        chosen = rival;
        closest = cost;
      }
    }
    if (chosen === undefined) return undefined;
    const held = decode(chosen);
    const placed = preparePlaceHumanArm(setup, false)(c.frames[0]![1]!)(chosen);
    const solved: IAutoMoviePose = write(held);
    const seed = readSeed(solved);
    if (seed === null) return undefined;
    return {
      pose: solved,
      angles: held,
      seed,
      wrist: {
        point: left ? humanArmMirrorFlip(placed.wrist) : placed.wrist,
        rotation: left ? humanArmMirrorTurn(placed.hand) : placed.hand,
      },
      elbow: left ? humanArmMirrorFlip(placed.elbow) : placed.elbow,
    };
  };
}
