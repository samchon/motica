import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieResult,
} from "@automovie/interface";

import { mirrorHumanArmRefusal } from "../../bone-symmetry/mirrorHumanArmRefusal";
import type { IAdmittedHumanArmTrajectory } from "../solver/IAdmittedHumanArmTrajectory";
import { planHumanArmTrajectory } from "../solver/planHumanArmTrajectory";
import type { IMirrorTold as IHumanArmTrajectoryMirrorTold } from "./IMirrorTold";
import type { IProblem as IHumanArmTrajectoryProblem } from "./IProblem";
import type { ISolved as IHumanArmTrajectorySolved } from "./ISolved";

/**
 * Solve and certify the problem at its geometric stations and between them.
 *
 * Track prescribed holds on their swivel and retime free transports on their
 * paths. Placement failures use bounded repairs and the original model
 * certifies the full path, including each repair's joins. Two arms are checked
 * together and left-first problems are solved in the right-first mirror.
 *
 * @param read The problem on given waypoints' seconds.
 * @param times The authored stations in ascending seconds. Used to place
 *   stations between them when a lay is absent.
 * @param trajectory A laid route with its prepared geometry, pace and
 *   evaluation. When absent, fit the constrained stations and lay the route.
 * @param warm An earlier solution of this action on this span's seconds
 *   (`ISolved.state`, retimed by the caller where the span changed): tried
 *   as a proposal for missing constrained poses and as a route where the
 *   current model admits it.
 * @param stretches Whether the span is its law's own, lengthened by a replan
 *   at a slower tempo; a laid trajectory refused only for its speed is then
 *   handed back for the span it needs before any optimisation. False for a
 *   span a meeting fixes.
 * @param told Where the plan tells whether it read the mirror image and,
 *   with a `duration` refusal, the solution it was reached at
 *   (`IMirrorTold.state`); a fresh record when absent.
 * @returns The trajectories in problem order, or the constraints that
 *   prevented the route from being admitted.
 */
export function solve(
  read: (times: readonly number[]) => IHumanArmTrajectoryProblem,
  times: readonly number[],
  trajectory?: IAdmittedHumanArmTrajectory,
  warm?: IAutoMovieMotionHumanArmTrajectory.IState,
  stretches: boolean = false,
  told: IHumanArmTrajectoryMirrorTold = { flip: false },
): IAutoMovieResult<IHumanArmTrajectorySolved, IAutoMovieMotionError, null> {
  // A problem solved in its mirror image refuses in the mirror's names,
  // told here in the author's (`mirrorHumanArmRefusal`).
  const result: ReturnType<typeof planHumanArmTrajectory> =
    planHumanArmTrajectory(read, times, trajectory, warm, stretches, told);
  if (!told.flip) return result;
  const warnings: Pick<typeof result, "warnings"> = result.warnings === undefined
    ? {}
    : { warnings: result.warnings.map(mirrorHumanArmRefusal) };
  return result.success
    ? { ...result, ...warnings }
    : { ...result, ...warnings, errors: result.errors.map(mirrorHumanArmRefusal) };
}
