import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import { prepareRanged as humanArmTrajectoryModelPrepareRanged } from "../human-arm-trajectory-model/prepareRanged";
import type { IArm as IHumanArmTrajectoryArm } from "../human-arm-trajectory/IArm";
import type { IMirrorTold as IHumanArmTrajectoryMirrorTold } from "../human-arm-trajectory/IMirrorTold";
import type { IProblem as IHumanArmTrajectoryProblem } from "../human-arm-trajectory/IProblem";
import type { ISolved as IHumanArmTrajectorySolved } from "../human-arm-trajectory/ISolved";
import { prepareHumanArmHermite } from "../kinematics/prepareHumanArmHermite";
import { mirrorHumanArmTrajectory } from "../mirrorHumanArmTrajectory";
import { prepareHumanArmTrajectoryContext } from "../prepareHumanArmTrajectoryContext";
import type { IHumanArmTrajectoryKnotRates } from "../timing/IHumanArmTrajectoryKnotRates";
import type { IHumanArmTrajectoryStretchContext } from "../timing/IHumanArmTrajectoryStretchContext";
import type { IHumanArmTrajectoryStretchGrid } from "../timing/IHumanArmTrajectoryStretchGrid";
import type { IHumanArmTrajectoryStretchKnots } from "../timing/IHumanArmTrajectoryStretchKnots";
import type { IHumanArmTrajectoryStretchSolution } from "../timing/IHumanArmTrajectoryStretchSolution";
import type { IHumanArmTrajectoryTransports } from "../timing/IHumanArmTrajectoryTransports";
import type { IReadHumanArmTrajectoryStretch } from "../timing/IReadHumanArmTrajectoryStretch";
import { closeHumanArmPaceDuration } from "../timing/closeHumanArmPaceDuration";
import { isHumanArmTrajectoryStretchAdmitted } from "../timing/isHumanArmTrajectoryStretchAdmitted";
import { placeHumanArmTrajectoryKnots } from "../timing/placeHumanArmTrajectoryKnots";
import { prepareBoundedHumanArmKnotRates } from "../timing/prepareBoundedHumanArmKnotRates";
import { prepareHumanArmContinuousDuration } from "../timing/prepareHumanArmContinuousDuration";
import { prepareHumanArmTrajectoryTransports } from "../timing/prepareHumanArmTrajectoryTransports";
import { prepareReadHumanArmPaceSlower } from "../timing/prepareReadHumanArmPaceSlower";
import { prepareSnapHumanArmTrajectory } from "../timing/prepareSnapHumanArmTrajectory";
import { readHumanArmTrajectoryStretchPlayback } from "../timing/readHumanArmTrajectoryStretchPlayback";
import type { IAdmittedHumanArmTrajectory } from "./IAdmittedHumanArmTrajectory";
import type { IHumanArmLaidTrajectoryRead } from "./IHumanArmLaidTrajectoryRead";
import type { IHumanArmTrajectoryReading } from "./IHumanArmTrajectoryReading";
import { isHumanArmMirrorLeftFirst } from "./isHumanArmMirrorLeftFirst";
import { prepareHumanArmPrescribed } from "./prepareHumanArmPrescribed";
import { prepareHumanArmTrajectoryEvaluate } from "./prepareHumanArmTrajectoryEvaluate";
import { prepareHumanArmTrajectorySolved } from "./prepareHumanArmTrajectorySolved";
import { prepareKeyedHumanArmTransports } from "./prepareKeyedHumanArmTransports";
import { prepareReadHumanArmTrajectoryAdmission } from "./prepareReadHumanArmTrajectoryAdmission";
import { prepareTrackHumanArmHolds } from "./prepareTrackHumanArmHolds";
import { prepareUnseededHumanArmTrajectory } from "./prepareUnseededHumanArmTrajectory";
import { readHumanArmRestInside } from "./readHumanArmRestInside";
import { repairHumanArmTrajectory } from "./repairHumanArmTrajectory";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/**
 * Admit, retime or repair a laid path. With no laid path, fit the constrained
 * stations before laying the free intervals. Only the neighbourhood of a
 * placement failure can reach the trajectory optimiser.
 * It records in `told` whether it reads the mirror image, so `solve` can tell a
 * refusal in the author's names.
 * Parameter read: The problem on given waypoints' seconds.
 * Parameter times: The first knots' seconds, ascending, on the frame grid.
 * Parameter trajectory: A laid trajectory the model refused, when one was read.
 * Parameter warm: An earlier solution of this action on this span's seconds.
 * Parameter stretches: Whether the span is its law's own, lengthened by a replan.
 * Parameter told: Set when the problem is solved in its mirror image.
 * Returns: Each arm's admitted trajectory, or the first terminal finding.
 */
export function planHumanArmTrajectory(
  read: (times: readonly number[]) => IHumanArmTrajectoryProblem,
  times: readonly number[],
  trajectory: IAdmittedHumanArmTrajectory | undefined,
  warm: IAutoMovieMotionHumanArmTrajectory.IState | undefined,
  stretches: boolean,
  told: IHumanArmTrajectoryMirrorTold,
): IAutoMovieResult<IHumanArmTrajectorySolved, IAutoMovieMotionError, null> {
  let warnings: readonly IAutoMovieMotionError[] | undefined;
  function solved(value: IHumanArmTrajectorySolved): IAutoMovieResult.ISuccess<IHumanArmTrajectorySolved, IAutoMovieMotionError> {
    return warnings === undefined ? { success: true, value } : { success: true, value, warnings };
  }
  function refused(error: IAutoMovieMotionError): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return { success: false, value: null, errors: [error], ...(warnings === undefined ? {} : { warnings }) };
  }
  // Reuse the geometric stations of the laid path. Where a laid path is
  // unavailable, allow a refinement between each pair of authored knots.
  const grid: readonly number[] =
    trajectory?.read.context.times ??
    times.flatMap((time: number, index: number): number[] => {
      const next: number | undefined = times[index + 1];
      if (next === undefined) return [time];
      const middle: number = time + (next - time) / 2;
      return middle > time && middle < next ? [time, middle] : [time];
    });
  const authored: IHumanArmTrajectoryProblem = trajectory?.read.problem ?? read(grid);
  const flip: boolean = trajectory === undefined
    ? isHumanArmMirrorLeftFirst(authored)
    : trajectory.read.mirrored === true;
  told.flip = flip;
  const reading: IReadHumanArmTrajectoryStretch = flip
    ? (t: readonly number[]): IHumanArmTrajectoryProblem =>
        mirrorHumanArmTrajectory(read(t))
    : read;
  const problem: IHumanArmTrajectoryProblem = trajectory === undefined && flip
    ? mirrorHumanArmTrajectory(authored)
    : authored;
  const contextOf: IHumanArmTrajectoryStretchContext =
    trajectory?.read.of ??
    prepareHumanArmTrajectoryContext(
      problem.body,
      problem.arms.map(
        (arm: IHumanArmTrajectoryArm): AutoMovieHumanSide => arm.side,
      ),
    );
  const context: IHumanArmTrajectoryModelContext = trajectory?.read.context ?? contextOf(problem);
  // The span's first instant is fixed: the arm the trajectory leaves from, as
  // the action is entered, which no solve moves. A rest inside a body is
  // refused at once, naming the instant: no path leaves it clear.
  const inside: IAutoMovieMotionError | undefined = readHumanArmRestInside(
    context,
    problem,
  );
  if (inside !== undefined) return refused(inside);
  // An earlier trajectory can suggest the constrained poses where no lay
  // exists, even if the changed sites prevent using that trajectory directly.
  const warmCurves: readonly ReturnType<typeof prepareHumanArmHermite>[] | undefined =
    warm !== undefined && warm.x.length === problem.arms.length
      ? warm.x.map((arm) => prepareHumanArmHermite(warm.times, arm))
      : undefined;
  if (trajectory === undefined) {
    const proposed: number[][][] | undefined =
      warmCurves?.map((curve, a: number): number[][] => {
        const ranged: ReturnType<typeof humanArmTrajectoryModelPrepareRanged> =
          humanArmTrajectoryModelPrepareRanged(context, a);
        return grid.map((t: number): number[] => ranged(curve(t).coordinates));
      });
    const seeded: ReturnType<typeof prepareUnseededHumanArmTrajectory> = prepareUnseededHumanArmTrajectory(
      { problem, context, of: contextOf, ...(flip ? { mirrored: true } : {}) },
      proposed,
    );
    if (!seeded.success) return seeded;
    warnings = seeded.warnings;
    trajectory = seeded.value;
  }
  const fine: IHumanArmTrajectoryModelContext = trajectory.read.context;
  const evaluate: ReturnType<typeof prepareHumanArmTrajectoryEvaluate> =
    trajectory.read.evaluate;
  const whole: IHumanArmTrajectoryStretchGrid = { reading, contextOf, grid, fine };
  if (trajectory.read.evaluation === undefined)
    trajectory = {
      ...trajectory,
      read: { ...trajectory.read, evaluation: evaluate(trajectory.read.x) },
    };
  const initialEvaluation: IHumanArmTrajectoryModelEvaluation = trajectory.read.evaluation!;
  if (initialEvaluation.worst.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE)
    return solved({
      trajectories: trajectory.trajectories,
      state: { times: [...fine.times], x: trajectory.read.x, penalty: 0 },
    });
  const bounded: ReturnType<typeof prepareBoundedHumanArmKnotRates> =
    prepareBoundedHumanArmKnotRates(fine);
  const solvedAt: ReturnType<typeof prepareHumanArmTrajectorySolved> =
    prepareHumanArmTrajectorySolved(fine, bounded);
  const span: number = fine.times[fine.n - 1]! - fine.times[0]!;
  function paceRefusal(
    minimum: number | null,
    x: number[][][],
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    if (stretches && minimum !== null)
      told.state = { times: [...fine.times], x, penalty: 0 };
    return refused(toHumanMotionError({
      kind: "reach",
      axis: "duration",
      value: span,
      feasible: minimum === null ? null : {
        kind: "range",
        minimum: closeHumanArmPaceDuration(minimum),
        maximum: null,
        unit: "s",
      },
      reason: `the laid trajectory of the ${problem.arms.map((a: IHumanArmTrajectoryArm): string => a.side).join(" and ")} arm moves faster than the admitted pace`,
      fix: stretches ? "give the action more time" : "allow more time between the fixed action cues",
    }));
  }

  // A laid trajectory that misses only its speed has the transports its
  // reading fails retimed along their own paths (TOPP-RA,
  // `prepareHumanArmTrajectoryTransports`): each transport's least duration
  // within every joint's velocity limit and the law's own pace, its time map
  // slowed to its span where the span holds it, the holds kept at their
  // instants (a held site moves with the clock), and the trajectory read again in
  // full. A length refusal keeps the path and describes the pace it needs.
  if (initialEvaluation.placement.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE) {
    const retimed: IHumanArmTrajectoryTransports = prepareHumanArmTrajectoryTransports(fine)(
      trajectory.read.x,
      initialEvaluation.failing,
    );
    if (retimed.success) {
      if (retimed.ratio <= 1) {
        const x: number[][][] = retimed.x;
        const evaluation: IHumanArmTrajectoryModelEvaluation =
          trajectory.read.evaluate(x);
        if (evaluation.worst.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE)
          return solved(solvedAt(x));
        trajectory = {
          ...trajectory,
          refused: evaluation.worst.term,
          read: { ...trajectory.read, x, evaluation },
        };
      } else return paceRefusal(span * retimed.ratio, trajectory.read.x);
    }
    if (trajectory.read.evaluation!.placement.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE) {
      const x: number[][][] = trajectory.read.x;
      const factor: number | undefined = prepareReadHumanArmPaceSlower(fine)(x);
      return paceRefusal(factor === undefined ? null :
        Math.max(span * factor, prepareHumanArmContinuousDuration(fine)(x)), x);
    }
  }

  // A hold whose hand pose its law prescribes is tracked frame by frame
  // before anything is optimised (`prepareTrackHumanArmHolds`): it needs no
  // solve.
  const prescribed: (g: number) => boolean = prepareHumanArmPrescribed(fine);
  const laidTrajectory: IAdmittedHumanArmTrajectory = trajectory;
  trajectory = prepareTrackHumanArmHolds(fine, prescribed, bounded)(
    trajectory,
    trajectory.read.evaluation!,
  );
  if (trajectory.admitted)
    return solved({
      trajectories: trajectory.trajectories,
      state: { times: [...fine.times], x: trajectory.read.x, penalty: 0 },
    });

  // An earlier plan's solution of this action, read on its own knots as it
  // stands, is the plan where the model admits it there and on the frame
  // grid.
  if (warm !== undefined && warmCurves !== undefined) {
    const knotted: IHumanArmTrajectoryStretchKnots = placeHumanArmTrajectoryKnots(
      whole,
      prepareSnapHumanArmTrajectory(grid)(warm.times),
    );
    const c: IHumanArmTrajectoryModelContext = knotted.context;
    const seed: number[][][] = warmCurves.map(
      (curve, a: number): number[][] => {
        const ranged = humanArmTrajectoryModelPrepareRanged(c, a);
        return knotted.knots.map((g: number, k: number): number[] =>
          k === 0
            ? [...c.rest[a]!]
            : k === c.n - 1 && !c.open
              ? [...c.back[a]!]
              : ranged(curve(grid[g]!).coordinates),
        );
      },
    );
    const rates: IHumanArmTrajectoryKnotRates = prepareBoundedHumanArmKnotRates(c)(
      seed,
    );
    const played: IHumanArmTrajectoryReading =
      prepareReadHumanArmTrajectoryAdmission(c, fine.times, evaluate)(
        seed,
        rates,
      );
    const earlier: IHumanArmTrajectoryStretchSolution = {
      ...knotted,
      x: seed,
      rates,
      evaluation: played.evaluation,
      penalty: warm.penalty,
      played,
    };
    if (isHumanArmTrajectoryStretchAdmitted(earlier))
      return solved(readHumanArmTrajectoryStretchPlayback(earlier));
  }

  // The transports the trajectory still fails are keyed again in closed form
  // between its tracked holds (`prepareKeyedHumanArmTransports`) before
  // anything is optimised, also where an earlier solution was given and
  // refused as it stands: the laid trajectory is handed forward with it, and
  // the optimiser keeps a transport only where a key's admissible swivels are
  // empty (moveit2 `moveit_core/robot_state/src/cartesian_interpolator.cpp`,
  // `validateAndImproveInterval`: an IK state where an interval fails).
  const evaluation: IHumanArmTrajectoryModelEvaluation = trajectory.read.evaluation!;
  const keyed: IHumanArmLaidTrajectoryRead | undefined =
    prepareKeyedHumanArmTransports(fine, prescribed)(
      laidTrajectory.read.x,
      trajectory.read,
      evaluation,
    );
  if (keyed !== undefined) return solved(solvedAt(keyed.x));

  // Bound the repair from the current trajectory. Tracking can move other
  // frames and shift the defects beyond the original neighbourhood.
  if (evaluation.placement.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE) {
    const factor: number | undefined = prepareReadHumanArmPaceSlower(fine)(trajectory.read.x);
    return paceRefusal(factor === undefined ? null :
      Math.max(span * factor, prepareHumanArmContinuousDuration(fine)(trajectory.read.x)),
      trajectory.read.x);
  }
  const repaired: ReturnType<typeof repairHumanArmTrajectory> =
    repairHumanArmTrajectory(fine, trajectory, solvedAt);
  if (repaired.trajectory !== undefined) return solved(repaired.trajectory);
  const { axis, value, what }: IHumanArmTrajectoryModelEvaluation["placement"] = evaluation.placement;
  return refused(toHumanMotionError({
    kind: "reach",
    axis,
    ...(repaired.quadratic === undefined ? {} : { quadratic: repaired.quadratic }),
    value,
    reason: what,
    fix: "give the obstructed span a clear waypoint or move its obstructing surface",
  }));
}
