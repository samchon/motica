import type {
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePlanPhysicalFloorSupportTargets,
  IAutoMoviePlanPhysicalSupportTargets,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalBalance } from "../../physics/AutoMovieEnginePhysicalBalance";
import { prepareRebasePhysicalTargets } from "../physical-joint-targets/prepareRebasePhysicalTargets";
import { preparePhysicalSupportPoint } from "../physical-shape-reads/preparePhysicalSupportPoint";
import { preparePhysicalSupportRootDrop } from "../physical-support-planning/preparePhysicalSupportRootDrop";
import { preparePlanPhysicalFloorSupportTargets } from "../physical-support-planning/preparePlanPhysicalFloorSupportTargets";
import { mapAvailableResult } from "../validation-shared/mapAvailableResult";
import type { IPhysicalBalancePlanTargetsLimb } from "./IPhysicalBalancePlanTargetsLimb";

export function preparePhysicalBalancePlanTargets(
  fixed: AutoMovieEnginePhysicalBalance.IPlanTargetsFixed,
): (moment: AutoMovieEnginePhysicalBalance.IPlanTargetsMoment) => IAutoMovieResult<IAutoMoviePlanPhysicalSupportTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMoviePlanPhysicalSupportTargets.IResult | null> {
  /*
   * Fit world support intent in the measured floating-base frame. Reach-derived
   * lowering remains a separate root motor request; no lowered virtual root is
   * passed off as the actual stance frame.
   */
  const { profile, pattern, root, maximumRootDrop } = fixed;
  const rebase: ReturnType<
    typeof prepareRebasePhysicalTargets
  > = prepareRebasePhysicalTargets(root);
  const limbs: IPhysicalBalancePlanTargetsLimb[] = pattern.limbs.map(
    (limb: IAutoMovieFootfallPattern["limbs"][number]): IPhysicalBalancePlanTargetsLimb => ({
      bone: limb.bone,
      endpoint: preparePhysicalSupportPoint(limb.localPoint),
    }),
  );
  const drop: ReturnType<
    typeof preparePhysicalSupportRootDrop
  > = preparePhysicalSupportRootDrop({
    profile,
    pattern,
  });
  const fit: ReturnType<
    typeof preparePlanPhysicalFloorSupportTargets
  > = preparePlanPhysicalFloorSupportTargets({
    profile,
    pattern,
    floor: fixed.floor,
    maximumRootDrop: 0,
    passes: 1,
    iterations: fixed.iterations,
    tolerance: fixed.tolerance,
  });
  return (
    input: AutoMovieEnginePhysicalBalance.IPlanTargetsMoment,
  ): IAutoMovieResult<IAutoMoviePlanPhysicalSupportTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMoviePlanPhysicalSupportTargets.IResult | null> => {
    const original: IAutoMovieRigidTransform = input.targets[root]!;
    const targets: Record<string, IAutoMovieRigidTransform> = rebase(
      input.seed ?? input.targets,
      input.pose,
    );
    const goals: Record<string, IAutoMovieVector3> = Object.fromEntries(
      limbs.map(({ bone, endpoint }): [string, IAutoMovieVector3] => [
        bone,
        input.goals[bone] ?? endpoint(input.targets[bone]!),
      ]),
    );
    const rootDrop: number = drop({
      maximumRootDrop,
      targets: rebase(input.targets, input.intent ?? original),
      goals,
    });
    const fitted = fit({
      planted: input.planted,
      targets,
      goals,
      endpointHeights: Object.fromEntries(
        input.planted.map((bone: string): [string, number] => [
          bone,
          goals[bone]!.y,
        ]),
      ),
    });
    return mapAvailableResult(
      fitted,
      (fitValue: IAutoMoviePlanPhysicalFloorSupportTargets.IResult): IAutoMoviePlanPhysicalSupportTargets.IResult => ({
        targets: fitValue.targets,
        residuals: fitValue.residuals,
        rootDrop,
      }),
    );
  };
}
