import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { trajectoryArmGoal } from "../arm-placement/trajectoryArmGoal";
import { FIT_CLEAR_ARM_POSE_STEP } from "../arm-pose-planning/FIT_CLEAR_ARM_POSE_STEP";
import type { IFitClearArmPoseProps } from "../arm-pose-planning/IFitClearArmPoseProps";
import type { IFitClearArmPoseReach } from "../arm-pose-planning/IFitClearArmPoseReach";
import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanHandOf } from "./humanHandOf";
import type { Live } from "./prepare-fit-clear-arm-pose/Live";
import { prepareGoal } from "./prepare-fit-clear-arm-pose/prepareGoal";
import { preparePoseBones } from "./preparePoseBones";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";

type IArmPoseResult = IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>;

/**
 * Whether one posture's arm goals have a clear arm pose, judged by the arm
 * planner itself: the posture's goals for the arm (and for a second arm on the
 * same implement) are laid as a one-instant trajectory (`trajectoryArmGoal`) whose hold
 * is the goal, every term of the goal hard (its working point, its face, its
 * limits) and the planner's clearance against the body the judge. Either the
 * planner admits a pose, and its arms are the answer, or it refuses, and its
 * refusal, which names what holds the arm off, is the answer "no clear pose
 * here".
 *
 * The trajectory holds the goal from the action's start (`ready` at `start`) for
 * one frame step (`STEP`), the shortest span the planner lays, so no reach is
 * searched or judged: only where the arm can be decides. The hold is seeded
 * from the arms the posture's own limb fit gives, which reach the goal but may
 * pass through the body; the planner moves them clear or refuses. A caller
 * whose action reaches the goal from a known pose over a known time and returns
 * to it (`reach`) has the hold reached instead: from the arms of that pose,
 * over that time, held on its one instant and returned, paced as a minimum-jerk
 * movement over it, so the planner searches the hold's configurations from its
 * own starts as the action's trajectory does, and a pose the limb fit cannot turn
 * into is still found. The answer is read from the traced posture at the end
 * of the span, never from the request (`trajectoryArmGoalGoals`).
 *
 * A caller that places the body searches on this verdict (a stroke's address
 * moves the stance until its contact pose is clear); a law never catches the
 * refusal to carry on.
 * Parameter fixed: The body, the arm and the second arm with its grasp.
 * Returns: The reader, at the posture whose limbs write the arms' goals and the
 * reach that comes to the hold, of the verdict: clear with the traced posture,
 * or findings for a missing arm goal or a refused fit.
 */
export function prepareFitClearArmPose(
  fixed: Omit<IFitClearArmPoseProps, Live>,
): (props: Pick<IFitClearArmPoseProps, Live>) => IArmPoseResult {
  const { body, side, second, grasp }: typeof fixed = fixed;
  const sides: readonly AutoMovieHumanSide[] =
    second === undefined ? [side] : [side, second];
  const selected: readonly ReturnType<typeof prepareGoal>[] = sides.map(prepareGoal);
  const hands: readonly AutoMovieHumanoidBone[] = sides.map(humanHandOf);
  const requested: readonly AutoMovieHumanoidBone[] =
    second === side ? [humanHandOf(side)] : hands;
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    requested,
  );
  return (
    props: Pick<IFitClearArmPoseProps, Live>,
  ): IArmPoseResult => {
    const goals: IAutoMovieHumanLimbGoal[] = [];
    const errors: IAutoMovieMotionError[] = [];
    for (const read of selected) {
      const goal: ReturnType<typeof read> = read(props.posture);
      if (goal.success) goals.push(goal.value);
      else errors.push(...goal.errors);
    }
    if (errors.length !== 0) return { success: false, value: null, errors };
    const reach: IFitClearArmPoseReach | undefined = props.reach;
    const opening: ReturnType<typeof resolve> | undefined = reach === undefined ? resolve(props.posture) : undefined;
    if (opening?.admission?.success === false) return opening.admission;
    const seed: IAutoMoviePose = reach?.entry ?? opening!.pose;
    const ready: number = reach?.seconds ?? 0;
    const relax: number = reach === undefined ? FIT_CLEAR_ARM_POSE_STEP : ready;
    const end: number =
    reach === undefined ? FIT_CLEAR_ARM_POSE_STEP : ready + reach.back;
    const plan: IAutoMovieMotionHumanActionPlan = {
      end: end,
      events: [],
      contacts: [],
      posture: (): IAutoMovieMotionHumanPosture => props.posture,
    };
    // The minimum-jerk reach and return each peak at 15/8 of their mean
    // speed over the farthest wrist's travel.
    const pace: number | undefined =
    reach === undefined ? undefined : paceOf(reach);
    function paceOf(stated: IFitClearArmPoseReach): number {
      const wrists: IAutoMovieResolvedBones = bones(stated.entry);
      return Math.max(
        ...goals.map(
          (goal: IAutoMovieHumanLimbGoal, i: number): number =>
            ((15 / 8) *
              AutoMovieEngineVector3.distance(
                goal.point,
                wrists[AutoMovieEngineBoneIndex[hands[i]!]]!.worldPosition,
              )) /
            Math.min(stated.seconds, stated.back),
        ),
      );
    }
    const traced: IAutoMovieMotionHumanActionPlan = trajectoryArmGoal({
        context: { body, entry: { pose: seed } },
        plan,
        side,
        span: { start: 0, ready, relax, end },
        ...(pace === undefined ? {} : { pace: (): number => pace }),
        ...(grasp === undefined ? {} : { grasp }),
        ...(second === undefined
          ? {}
          : {
              with: [
                { side: second, ...(grasp === undefined ? {} : { grasp }) },
              ],
            }),
    });
    const prepared: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(traced);
    return withContactWarnings(
      prepared.success
        ? { ...prepared, value: prepared.value.posture(relax) }
        : { ...prepared, value: null },
      opening?.admission,
    );
  };
}
