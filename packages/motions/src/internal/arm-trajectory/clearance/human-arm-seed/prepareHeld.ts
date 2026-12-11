import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IContext as IHumanArmTrajectoryModelContext } from "../../human-arm-trajectory-model/IContext";
import type { ISite as IHumanArmTrajectoryModelSite } from "../../human-arm-trajectory-model/ISite";
import { prepareInner as humanArmTrajectoryModelPrepareInner } from "../../human-arm-trajectory-model/prepareInner";
import { prepareHumanArmSeedHold } from "../../prepareHumanArmSeedHold";
import { prepareHumanArmSeedInstant } from "../../prepareHumanArmSeedInstant";
import type { IProblem as IHumanArmSeedProblem } from "./IProblem";

/**
 * Read the first shared hold's feasibility without solving its trajectory.
 *
 * @param problem The problem.
 * @param context Its context.
 * @returns The reader of the solved pose, or undefined if there is no shared
 *   hold, at a proposed trajectory's coordinates at these knots, by arm.
 *   An infeasible first hold returns the original reach findings.
 */
export function prepareHeld(
  problem: IHumanArmSeedProblem,
  context: IHumanArmTrajectoryModelContext,
): (
  from: readonly (readonly (readonly number[])[])[],
) => IAutoMovieResult<number[][] | undefined, IAutoMovieMotionError, null> {
  const inner: ReturnType<typeof humanArmTrajectoryModelPrepareInner> =
    humanArmTrajectoryModelPrepareInner(context);
  let k: number = 1;
  while (
    k < context.n &&
    !(
      inner(k) &&
      context.sites.every(
        (
          sites: readonly (IHumanArmTrajectoryModelSite | undefined)[],
        ): boolean => sites[k] !== undefined,
      )
    )
  )
    ++k;
  if (k === context.n) return (): IAutoMovieResult.ISuccess<undefined, IAutoMovieMotionError> => ({ success: true, value: undefined });
  const hold: number = k;
  const solve: ReturnType<typeof prepareHumanArmSeedHold> =
    prepareHumanArmSeedHold(
      problem,
      context,
      hold,
      prepareHumanArmSeedInstant(problem),
    );
  return (
    from: readonly (readonly (readonly number[])[])[],
  ): ReturnType<typeof solve> =>
    solve(
      undefined,
      from.map(
        (arm: readonly (readonly number[])[]): readonly number[] =>
          arm[hold]!,
      ),
    );
}
