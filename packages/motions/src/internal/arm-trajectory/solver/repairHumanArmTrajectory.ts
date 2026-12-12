import type { IAutoMovieMotionError } from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareSeed } from "../clearance/human-arm-seed/prepareSeed";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import type { ISolved as IHumanArmTrajectorySolved } from "../human-arm-trajectory/ISolved";
import { windowHumanArmTrajectoryContext } from "../kinematics/windowHumanArmTrajectoryContext";
import { prepareOptimise } from "../timing/human-arm-optimiser/prepareOptimise";
import type { IAdmittedHumanArmTrajectory } from "./IAdmittedHumanArmTrajectory";
import type { prepareHumanArmTrajectorySolved } from "./prepareHumanArmTrajectorySolved";

/**
 * Repair interior obstructions on the laid trajectory's own stations. The ends of
 * each repair keep their original coordinates and their neighbours beyond
 * them. Every frame of a candidate is admitted again on the original grid,
 * including the joins and the law's pace.
 *
 * Parameter fine: The action's geometry on the trajectory's frame grid.
 * Parameter trajectory: The laid trajectory the model refused, with its
 *   reading.
 * Parameter solvedAt: The plan on that grid, at every frame's coordinates.
 * Returns: The plan when the bounded repairs and their joins are admitted.
 */
export function repairHumanArmTrajectory(
  fine: IHumanArmTrajectoryModelContext,
  trajectory: IAdmittedHumanArmTrajectory,
  solvedAt: ReturnType<typeof prepareHumanArmTrajectorySolved>,
): IRepairOutcome {
  const evaluation: IEvaluation | undefined = trajectory.read.evaluation;
  if (evaluation === undefined || fine.still || fine.n < 3) return {};
  const failed: readonly boolean[] = evaluation.obstructed;
  let quadratic: IAutoMovieMotionError.IQuadraticTermination | undefined;

  type IWindow = { from: number; to: number };
  // Leave one movable station beside a defect before the fixed join, then
  // include its neighbouring intervals if a first repair cannot join.
  for (const margin of [2, 4]) {
    const windows: IWindow[] = [];
    for (let k: number = 0; k < fine.n; ++k) {
      if (!failed[k]) continue;
      const from: number = Math.max(0, k - margin);
      const to: number = Math.min(fine.n - 1, k + margin);
      const previous: IWindow | undefined = windows.at(-1);
      if (previous === undefined || previous.to < from)
        windows.push({ from, to });
      else previous.to = to;
    }
    if (windows.length === 0) return {};

    const x: number[][][] = trajectory.read.x.map(
      (arm: number[][]): number[][] => [...arm],
    );
    let complete: boolean = true;
    for (const { from, to } of windows) {
      const selected: number[] = Array.from(
        { length: to - from + 1 },
        (_, i: number): number => from + i,
      );
      const open: boolean = to === fine.n - 1 && fine.open;
      const window: IHumanArmTrajectoryModelContext | undefined = windowHumanArmTrajectoryContext(
        fine,
        selected,
        false,
        !open,
      );
      if (window === undefined) {
        complete = false;
        break;
      }
      const local: IHumanArmTrajectoryModelContext = {
        ...window,
        rest: x.map((arm: number[][]): number[] => arm[from]!),
        back: x.map((arm: number[][]): number[] => arm[to]!),
        beyond: {
          before:
            from === 0
              ? fine.beyond?.before
              : x.map((arm: number[][]): number[] => arm[from - 1]!),
          after:
            to === fine.n - 1
              ? fine.beyond?.after
              : x.map((arm: number[][]): number[] => arm[to + 1]!),
        },
      };
      const seed: number[][][] = x.map((arm: number[][]): number[][] => arm.slice(from, to + 1));
      const optimise: ReturnType<typeof prepareOptimise> = prepareOptimise(local);
      let answer: ReturnType<typeof optimise> = optimise(seed);
      const originalQuadratic = answer.quadratic;
      // An obstacle can separate the endpoints' clear configurations into
      // different local basins. Try the existing OMPL seed only in a free
      // transport. A hold carries task constraints the sampler cannot change.
      if (
        answer.evaluation.worst.value > HUMAN_ARM_TRAJECTORY_TOLERANCE &&
        !open &&
        local.sites.every((sites) => !sites.slice(1, -1).some((site) => site !== undefined))
      ) {
        const pinned: (number[][] | undefined)[] = new Array(local.n);
        pinned[local.n - 1] = local.back;
        answer = optimise(prepareSeed(local, local)(pinned));
      }
      if (answer.evaluation.worst.value > HUMAN_ARM_TRAJECTORY_TOLERANCE) {
        quadratic ??= originalQuadratic ?? answer.quadratic;
        complete = false;
        break;
      }
      for (let a: number = 0; a < x.length; ++a)
        for (let k: number = from + 1; k < (open ? to + 1 : to); ++k)
          x[a]![k] = answer.x[a]![k - from]!;
    }
    if (
      !complete ||
      trajectory.read.evaluate(x).worst.value > HUMAN_ARM_TRAJECTORY_TOLERANCE
    )
      continue;
    return { trajectory: solvedAt(x) };
  }
  return quadratic === undefined ? {} : { quadratic };
}

/** A certified repair or the original solver finding if a trial stopped. */
interface IRepairOutcome {
  readonly trajectory?: IHumanArmTrajectorySolved;
  readonly quadratic?: IAutoMovieMotionError.IQuadraticTermination;
}
