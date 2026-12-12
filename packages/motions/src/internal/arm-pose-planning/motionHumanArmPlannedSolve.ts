import { HUMAN_ARM_PREPARATION_ABORT } from "./HUMAN_ARM_PREPARATION_ABORT";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanArmPlayed } from "../arm-contact-playback/prepareHumanArmPlayed";
import { motionHumanArmRetimed } from "../arm-motion-phrases/motionHumanArmRetimed";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../arm-trajectory/human-arm-trajectory-model/IEvaluation";
import type { IWorst as IHumanArmTrajectoryModelWorst } from "../arm-trajectory/human-arm-trajectory-model/IWorst";
import type { IMirrorTold as IHumanArmTrajectoryMirrorTold } from "../arm-trajectory/human-arm-trajectory/IMirrorTold";
import type { IProblem as IHumanArmTrajectoryProblem } from "../arm-trajectory/human-arm-trajectory/IProblem";
import { solve as humanArmTrajectorySolve } from "../arm-trajectory/human-arm-trajectory/solve";
import type {
  IAdmittedHumanArmTrajectory,
} from "../arm-trajectory/solver/IAdmittedHumanArmTrajectory";
import { certifyHumanArmTracks } from "../arm-trajectory/timing/certifyHumanArmTracks";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { mirrorHumanArmRefusal } from "../bone-symmetry/mirrorHumanArmRefusal";
import type { IHumanArmPlannedInstant } from "./IHumanArmPlannedInstant";
import type { IHumanArmPlannedReadEntry } from "./IHumanArmPlannedReadEntry";
import type { IHumanArmPlannedRefusal } from "./IHumanArmPlannedRefusal";
import type { IHumanArmPlannedSolveScope } from "./IHumanArmPlannedSolveScope";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * The solve of an arms' plan (`humanArmPlannedPlanned`): the
 * laid trajectory kept when admitted; otherwise independent paths for a pair with
 * separate sites whose trajectory fails on collision, certified together; otherwise
 * the optimiser seeded by the trajectory and an earlier plan's solution, its own
 * solution or the path a refusal for time was reached at handed on. Each hand
 * then plays the finger state its bases carried. Read from the plan's body,
 * span, arms, handover, trajectory, readings and problem.
 * Parameter scope: What the plan solves with.
 * Parameter certificateOnly: Whether a laid route's refusal ends preparation.
 * Returns: Each arm's trajectory.
 * When no trajectory meets the constraints
 * (`HumanArmTrajectory.solve`).
 */
export function motionHumanArmPlannedSolve(
  scope: IHumanArmPlannedSolveScope,
  tentative: boolean = false,
  certificateOnly: boolean = false,
): IAutoMovieResult<readonly IAutoMovieMotionHumanArmTrajectory.Played[], IAutoMovieMotionError, null> {
  const {
    body,
    span,
    carries,
    plan,
    laid,
    fitted,
    aimed,
    without,
    read,
    instants,
    waypoints,
    problem,
    refusal,
    planned,
  }: IHumanArmPlannedSolveScope = scope;
  let solved: IAutoMovieMotionHumanArmTrajectory.Trajectory[] | undefined;
  const warnings: IAutoMovieMotionError[] = [];
  const admitted: IAdmittedHumanArmTrajectory | undefined =
    laid?.admitted === true ? laid : undefined;
  if (admitted === undefined) {
    // An earlier plan's solution of these arms, carried onto this span,
    // starts the solve; this plan's own is left for the next. Both are
    // keyed by the arms and the group's place among its plan's groups.
    const key: string =
      (plan?.ordinal === undefined ? "" : `${plan.ordinal}:`) +
      carries
        .map((c: IAutoMovieMotionHumanArmPlanned.IPlanned): string => c.side)
        .join("+");
    function reject(errors: readonly IAutoMovieMotionError[]): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
      const error: IAutoMovieMotionError = errors[0]!;
      if (!tentative) plan?.[HUMAN_ARM_PREPARATION_ABORT]?.(key, error, plan.stretches === true);
      const refused: IHumanArmPlannedRefusal | undefined = refusal();
      if (refused !== undefined) {
        refused.group = key;
        refused.error = error;
      }
      return { success: false, value: null, errors, ...(warnings.length ? { warnings } : {}) };
    }
    if (certificateOnly) {
      const evaluation: IHumanArmTrajectoryModelEvaluation | undefined =
        laid?.read.evaluation;
      const worst: IHumanArmTrajectoryModelWorst | undefined =
        evaluation !== undefined &&
        evaluation.placement.value > HUMAN_ARM_TRAJECTORY_TOLERANCE
          ? evaluation.placement
          : evaluation?.worst;
      const duration: boolean = worst?.axis === "duration";
      const failure: IAutoMovieMotionError =
        toHumanMotionError({
          kind: "reach",
          axis: worst?.axis ?? "target",
          value: duration ? span.end - span.start : (worst?.value ?? span.ready),
          reason: worst?.what ?? "the arm route has no prepared hold to certify",
          fix: duration
            ? "give the action more time"
            : "place the hand on a site its arm reaches with the body clear",
        });
      // Lay and solve share the right-first image. Report the displayed side.
      return reject([
        worst !== undefined && carries[0]?.side === "left"
          ? mirrorHumanArmRefusal(failure)
          : failure,
      ]);
    }
    function keep(state: IAutoMovieMotionHumanArmTrajectory.IState): void {
      const last: IAutoMovieMotionHumanArmPlanned.ITogether["last"] =
        plan?.last;
      if (last === undefined) return;
      const next: IAutoMovieMotionHumanArmPlanned.IWarm = {
        group: key,
        span,
        state,
      };
      const index: number = last.findIndex(
        ({ group }: IAutoMovieMotionHumanArmPlanned.IWarm): boolean => group === key,
      );
      if (index < 0) last.push(next);
      else last[index] = next;
    }
    const earlier: IAutoMovieMotionHumanArmPlanned.IWarm | undefined =
      plan?.warm?.find(({ group }): boolean => group === key);
    const separate:
      | IAutoMovieMotionHumanArmTrajectory.Trajectory[]
      | undefined =
      earlier === undefined &&
      (laid?.refused === "probe" || laid?.refused === "swept") &&
      carries.length === 2 &&
      carries.every(
        (carry: IAutoMovieMotionHumanArmPlanned.IPlanned): boolean =>
          carry.on === undefined &&
          carry.grasp === undefined &&
          carry.perceived === undefined,
      )
        ? independent(laid)
        : undefined;
    if (separate !== undefined) solved = separate;
    else {
      // A hold from the first instant (`ready` at `start`) has no reach:
      // the arm is already on its site as it enters, so its hold starts
      // from the rest it enters in, not from a cold fit of another branch
      // that no path of no time could join.
      // A refusal for time hands on the path it was reached at: the replan
      // at the slower time the refusal names starts from it (`warm`).
      const told: IHumanArmTrajectoryMirrorTold = { flip: false };
      let result: ReturnType<typeof humanArmTrajectorySolve>;
      try {
        const guesses: readonly IAutoMovieMotionHumanArmAngles.IAngles[] | undefined =
          laid === undefined
            ? carries.map((c, a) => span.ready <= span.start ? c.rest : fitted(a)(span.ready))
            : undefined;
        const times: readonly number[] = laid?.read.context.times ?? waypoints();
        result = humanArmTrajectorySolve(
          (knots: readonly number[]): IHumanArmTrajectoryProblem =>
            problem(knots, guesses),
          times,
          laid,
          earlier === undefined
            ? undefined
            : motionHumanArmRetimed(earlier, span),
          plan?.stretches === true,
          told,
        );
      } catch (error: unknown) {
        if (!isHumanMotionAbort(error) || error.structural) throw error;
        return reject(error.findings?.map((finding) =>
          toHumanMotionError(finding.refusal, finding.time, finding.point)) ?? [error]);
      }
      if (result.warnings !== undefined) warnings.push(...result.warnings);
      if (!result.success) {
        if (!tentative && told.state !== undefined) keep(told.state);
        return reject(result.errors);
      }
      keep(result.value.state);
      solved = result.value.trajectories;
    }
  }
  // Freeze the fingers on the stations the completed plan read. Playback
  // samples the prepared curves in any order.
  const frames: IHumanArmPlannedInstant[] = instants.filter(
    ({ fingers }: IHumanArmPlannedInstant): boolean => fingers !== undefined,
  ).sort((x: IHumanArmPlannedInstant, y: IHumanArmPlannedInstant): number => x.time - y.time);
  const times: readonly number[] = frames.map(({ time }: IHumanArmPlannedInstant): number => time);
  const arms: readonly IAutoMovieMotionHumanArmTrajectory.Trajectory[] = solved ?? admitted!.trajectories;
  const value = arms.map((arm, a: number): IAutoMovieMotionHumanArmTrajectory.Played => {
    const digits: ReturnType<typeof prepareHumanArmPlayed> =
      prepareHumanArmPlayed(
        times,
        frames.map(
          ({
            fingers,
          }: IHumanArmPlannedInstant): IAutoMovieMotionHumanPosture["joints"] =>
            fingers![a]!,
        ),
      );
    return (t: number): IAutoMovieMotionHumanArmTrajectory.IPlayed => ({
      ...arm(t),
      digits: digits(t),
    });
  });
  return { success: true, value, ...(warnings.length ? { warnings } : {}) };

  /**
   * Try separate paths while keeping the coupled clock and borrowing
   * completed inputs only.
   */
  function independent(
    trajectory: IAdmittedHumanArmTrajectory,
  ): IAutoMovieMotionHumanArmTrajectory.Trajectory[] | undefined {
    const outside: symbol = Symbol();
    const completed = new Set(
      instants.filter(({ base }) => base !== undefined).map(({ time }) => time),
    );
    const source = new Map(
      read.map(
        (entry: IHumanArmPlannedReadEntry) => [entry.time, entry] as const,
      ),
    );
    function prior(t: number): IAutoMovieMotionHumanPosture {
      // A completed base at this time proves both original goals were read.
      if (!completed.has(t)) throw outside;
      return without(source.get(t)!.posture);
    }
    try {
      const tracks: IAutoMovieMotionHumanArmTrajectory.Trajectory[] = [];
      const notes: IAutoMovieMotionError[] = [];
      for (const [arm, carry] of carries.entries()) {
        const own: (t: number) => IAutoMovieHumanLimbGoal = aimed(arm);
        const result = planned(
          body,
          span,
          [{
            ...carry,
            goal: (
              _: IAutoMovieMotionHumanPosture,
              t: number,
            ): IAutoMovieHumanLimbGoal => {
              if (!completed.has(t)) throw outside;
              return own(t);
            },
          }],
          prior,
          { tempo: plan?.tempo },
          trajectory.read.context.speed,
        );
        if (!result.success) return undefined;
        if (result.warnings !== undefined) notes.push(...result.warnings);
        tracks.push(result.value[0]!);
      }
      const certified: ReturnType<typeof certifyHumanArmTracks> =
        certifyHumanArmTracks(trajectory.read.context, tracks);
      if (certified !== undefined) warnings.push(...notes);
      return certified;
    } catch (error: unknown) {
      if (error === outside || (isHumanMotionAbort(error) && !error.structural))
        return undefined;
      throw error;
    }
  }
}

/*
 * What the solve of an arms' plan reads.
 */
