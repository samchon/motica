import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IContext as IHumanArmTrajectoryModelContext } from "../../human-arm-trajectory-model/IContext";
import type { ISite as IHumanArmTrajectoryModelSite } from "../../human-arm-trajectory-model/ISite";
import { prepareInner as humanArmTrajectoryModelPrepareInner } from "../../human-arm-trajectory-model/prepareInner";
import { prepareHumanArmSeedHold } from "../../prepareHumanArmSeedHold";
import { prepareHumanArmSeedInstant } from "../../prepareHumanArmSeedInstant";
import type { IHold as IHumanArmSeedHold } from "./IHold";
import type { IHolds as IHumanArmSeedHolds } from "./IHolds";
import type { IProblem as IHumanArmSeedProblem } from "./IProblem";
import { prepareStill } from "./prepareStill";

/*
 * Hold poses solved by inverse kinematics, plus the initial path connecting
 * them. MoveIt's CHOMP adapter seeds its optimiser with a sampling planner
 * (`OptimizerAdapter::adaptAndPlan`, moveit/moveit, BSD-3-Clause,
 * 811328b1ba700f5d2dff69afc9737ac6cab66c9b). RRT-Connect reads valid poses
 * at their own times as in EXOTica's `TimeIndexedSamplingProblem::Update`.
 */

/**
 * Solve at each hold knot where an arm has a site. Carry the preceding
 * pose into the next solve, and reuse exact poses at existing knots during
 * refinement. A knot whose base and sites are the hold knot's before it
 * (a still hold) keeps that knot's pose unsolved: a hold instant is read
 * at its own waypoint alone (`HumanArmSeedInstant`, a still context), so
 * the pose admitted there is admitted here (`primitives/evaluation.md`,
 * reuse of a prepared pose for a hold whose base, goals and contacts are
 * fixed).
 * Parameter problem: The problem.
 * Parameter context: Its context.
 * Parameter times: The seconds of the knots `fixed` is solved on, a subset of
 * these.
 * Parameter fixed: Hold poses already solved on those knots.
 * Returns: The reader of the hold poses, at a proposed trajectory's
 * coordinates at these knots, by arm.
 * When a hold waypoint has no feasible pose.
 */
export function prepareHolds(
  problem: IHumanArmSeedProblem,
  context: IHumanArmTrajectoryModelContext,
  times: readonly number[] = [],
  fixed: IHumanArmSeedHolds = [],
): (from?: readonly (readonly (readonly number[])[])[]) => IAutoMovieResult<IHumanArmSeedHolds, IAutoMovieMotionError, null> {
  const inner: ReturnType<typeof humanArmTrajectoryModelPrepareInner> =
    humanArmTrajectoryModelPrepareInner(context);
  const still: ReturnType<typeof prepareStill> = prepareStill(problem);
  const sited: readonly boolean[] = context.times.map(
    (_: number, k: number): boolean =>
      inner(k) &&
      context.sites.some(
        (
          sites: readonly (IHumanArmTrajectoryModelSite | undefined)[],
        ): boolean => sites[k] !== undefined,
      ),
  );
  // How each waypoint holds: the pose already solved at its second, the one
  // of the waypoint before it where it reads nothing else, or its own solve.
  const holds: IHumanArmSeedHold[] = [];
  let solved: number = 0;
  let instant: ReturnType<typeof prepareHumanArmSeedInstant> | undefined;
  context.times.forEach((time: number, k: number): void => {
    if (!sited[k]) {
      holds.push({ kind: "none" });
      return;
    }
    while (solved < times.length && times[solved]! < time) ++solved;
    const pose: number[][] | undefined =
      times[solved] === time ? fixed[solved] : undefined;
    holds.push(
      pose !== undefined
        ? { kind: "fixed", pose }
        : sited[k - 1] === true && still(k - 1, k)
          ? { kind: "still" }
          : {
              kind: "solved",
              solve: prepareHumanArmSeedHold(
                problem,
                context,
                k,
                (instant ??= prepareHumanArmSeedInstant(problem)),
              ),
            },
    );
  });
  return (
    from?: readonly (readonly (readonly number[])[])[],
  ): IAutoMovieResult<IHumanArmSeedHolds, IAutoMovieMotionError, null> => {
    const out: (number[][] | undefined)[] = [];
    for (const [k, hold] of holds.entries()) {
      const previous: number[][] | undefined = out[k - 1];
      if (hold.kind === "fixed") out[k] = hold.pose;
      else if (hold.kind === "still") out[k] = previous;
      else if (hold.kind === "solved") {
        const solved: ReturnType<typeof hold.solve> = hold.solve(
          previous,
          from?.map(
            (arm: readonly (readonly number[])[]): readonly number[] =>
              arm[k]!,
          ),
        );
        if (!solved.success) return solved;
        out[k] = solved.value;
      }
    }
    return { success: true, value: out };
  };
}
