import { AutoMovieEngineHingedArmSwivel } from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieSwivelNear,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { preparePosedHumanArmClearance } from "../arm-clearance/HumanArmClearance";
import { prepareHumanArmObservationLimbs } from "../arm-observation/prepareHumanArmObservationLimbs";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { HUMAN_ARM_TRAJECTORY_STEP } from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { prepareReadHumanLimbSeed } from "../body-kinematics/prepareReadHumanLimbSeed";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { trajectoryLimbSwivelsSwivels } from "../limb-swivel/trajectoryLimbSwivelsSwivels";
import type { ITrajectoryArmGoalArm } from "./ITrajectoryArmGoalArm";
import type { ITrajectoryArmGoalContext } from "./ITrajectoryArmGoalContext";
import type { TrajectoryArmGoalLimb } from "./TrajectoryArmGoalLimb";
import { trajectoryArmGoalRest } from "./trajectoryArmGoalRest";

/**
 * The arms a display shows as trajectories that start after their action take them
 * over, at one start: each trajectory's rest there. Before its trajectory an arm is the
 * plan's own. Where the plan writes it no goal at the display's last knot
 * before the start (the frame grid from the action's start and the plan's
 * events, `trajectoryLimbSwivels`), the display shows its joints, read at the start
 * without the goal. Where it writes one, the display places the goal at the
 * swivel and branch of its trajectory of the plan's goals, continued from the arms
 * the action is entered with (`readHumanSegmentLeaf.swivels`), and holds that
 * knot's swivel and branch until the trajectory takes over
 * (`trajectoryLimbSwivelKnots.between`). That trajectory is laid here on the same knots
 * and the goal at the start placed at its last knot, so the rest is the arm
 * shown, not a cold fit of the goal, which may turn the upper arm and the
 * forearm another way for the same hand place.
 * Parameter context: The action's context: the body and the arms it is entered
 * with.
 * Parameter plan: The law's plan, whose events the display knots at.
 * Parameter shown: The posture the display shows before the trajectories.
 * Parameter arms: The arms whose trajectories start together.
 * Returns: Each arm's rest, in the arms' order, at the trajectories' start,
 * seconds since the plan's start, positive.
 */
export function prepareTrajectoryArmGoalShownRests(
  context: ITrajectoryArmGoalContext,
  plan: IAutoMovieMotionHumanActionPlan,
  shown: (t: number) => IAutoMovieMotionHumanPosture,
  arms: readonly ITrajectoryArmGoalArm[],
): (start: number) => Rests {
  const body: IAutoMovieMotionHumanBody = context.body;
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const events: readonly number[] = plan.events.map(
    (event: IAutoMovieMotionEvent): number => event.time,
  );
  const members: readonly IArm[] = arms.map(
    (arm: ITrajectoryArmGoalArm): IArm => {
      const left: boolean = arm.side === "left";
      return {
        limb: left ? "leftArm" : "rightArm",
        seed: prepareReadHumanLimbSeed(body, left ? "leftArm" : "rightArm"),
        goal: left
          ? ({ limbs }) => limbs.leftArm
          : ({ limbs }) => limbs.rightArm,
        without: prepareHumanArmObservationLimbs(arm.side),
        angles: prepareHumanArmAnglesAngles(arm.side),
        posed: preparePosedHumanArmClearance(arm.side),
        rest: (): IAutoMovieMotionHumanArmAngles.IAngles =>
          trajectoryArmGoalRest(context, arm),
      };
    },
  );
  return (start: number): Rests => {
    const step: number = HUMAN_ARM_TRAJECTORY_STEP;
    const instants: number[] = events.filter(
      (t: number): boolean => t > 0 && t < start - 1e-9,
    );
    const last: number = instants.reduce(
      (latest: number, t: number): number => Math.max(latest, t),
      step * Math.floor((start - 1e-9) / step),
    );
    const states: readonly IState[] = members.map(
      (member: IArm): IState => ({
        member,
        placed: member.goal(shown(last)) !== undefined,
      }),
    );
    const written: readonly IArm[] = states
      .filter(({ placed }: IState): boolean => placed)
      .map(({ member }: IState): IArm => member);
    const at: IAutoMovieMotionHumanPosture = shown(start);

    // An arm with no goal before its trajectory: the plan's own joints.
    const own: IAutoMoviePose | undefined =
      written.length < members.length
        ? resolve(withoutArms(at, members)).pose
        : undefined;
    if (written.length === 0)
      return { success: true, value: members.map(
        ({ angles }: IArm): IAutoMovieMotionHumanArmAngles.IAngles =>
          angles(own!),
      ) };

    // An arm on a goal before its trajectory: the display's trajectory of the goals,
    // its first knot placed at the arms as entered (`rest`, on the plan's own
    // posture at its start), read at its last knot before the start.
    const entered: IAutoMoviePose = written.reduce(
      (pose: IAutoMoviePose, { posed, rest }: IArm): IAutoMoviePose =>
        posed(pose, rest()),
      resolve(withoutArms(shown(0), written)).pose,
    );
    const entry: Partial<Record<AutoMovieHumanLimb, IAutoMovieSwivelSeed>> = {};
    for (const { limb, seed: read } of written) {
      const seed: IAutoMovieSwivelSeed | null = read(entered);
      if (seed === null) continue;
      if (limb === "leftArm") entry.leftArm = seed;
      else entry.rightArm = seed;
    }
    const path: ReturnType<typeof trajectoryLimbSwivelsSwivels> = trajectoryLimbSwivelsSwivels({
      body,
      posture: shown,
      limbs: written.map(({ limb }: IArm): TrajectoryArmGoalLimb => limb),
      span: { start: 0, end: last },
      instants,
      entry,
    });
    if (!path.success) return path;
    const seeds: ReturnType<typeof path.value> = path.value(last);
    const left: IAutoMovieSwivelSeed | undefined = written.some(
      ({ limb }: IArm): boolean => limb === "leftArm",
    )
      ? seeds.leftArm
      : undefined;
    const right: IAutoMovieSwivelSeed | undefined = written.some(
      ({ limb }: IArm): boolean => limb === "rightArm",
    )
      ? seeds.rightArm
      : undefined;
    const pose: IAutoMoviePose = resolve(at, {
      near: {
        ...(left === undefined ? {} : { leftArm: prescribed(left) }),
        ...(right === undefined ? {} : { rightArm: prescribed(right) }),
      },
    }).pose;
    return { ...path, value: states.map(
      ({
        member: { angles },
        placed,
      }: IState): IAutoMovieMotionHumanArmAngles.IAngles =>
        angles(placed ? pose : own!),
    ) };
  };
}

type Rests = IAutoMovieResult<readonly IAutoMovieMotionHumanArmAngles.IAngles[], IAutoMovieMotionError, null>;

/**
 * One arm that a trajectory takes over.
 */
interface IArm {
  /**
   * Its limb.
   */
  limb: TrajectoryArmGoalLimb;

  /**
   * Its swivel and branch in a pose.
   */
  seed: ReturnType<typeof prepareReadHumanLimbSeed>;

  /**
   * Its goal in a posture.
   */
  goal: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieHumanLimbGoal | undefined;

  /**
   * A posture's goals without its own.
   */
  without: ReturnType<typeof prepareHumanArmObservationLimbs>;

  /**
   * Its angles in a pose.
   */
  angles: ReturnType<typeof prepareHumanArmAnglesAngles>;

  /**
   * A pose with the arm at given angles.
   */
  posed: ReturnType<typeof preparePosedHumanArmClearance>;

  /**
   * The angles it is entered at.
   */
  rest: () => IAutoMovieMotionHumanArmAngles.IAngles;
}

/**
 * An arm and whether the plan writes it a goal before its trajectory.
 */
interface IState {
  member: IArm;
  placed: boolean;
}

/**
 * A posture without the given arms' goals.
 */
function withoutArms(
  posture: IAutoMovieMotionHumanPosture,
  arms: readonly IArm[],
): IAutoMovieMotionHumanPosture {
  return {
    ...posture,
    limbs: arms.reduce(
      (
        limbs: IAutoMovieMotionHumanPosture["limbs"],
        { without }: IArm,
      ): IAutoMovieMotionHumanPosture["limbs"] => without(limbs),
      posture.limbs,
    ),
  };
}

/**
 * A limb placed at a seed.
 */
function prescribed(seed: IAutoMovieSwivelSeed): IAutoMovieSwivelNear {
  return {
    ...seed,
    tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
    prescribed: true,
  };
}
