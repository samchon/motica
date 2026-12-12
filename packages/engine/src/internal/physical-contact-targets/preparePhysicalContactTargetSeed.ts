import type {
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalTargetInterval,
  IAutoMoviePoses,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type {
  IAutoMovieEnginePhysicalBinding,
} from "../../physics/IAutoMovieEnginePhysicalBinding";
import { prepareProjectPhysicalTargets } from "../physical-simulation/prepareProjectPhysicalTargets";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import type { IPhysicalContactTargetSeed } from "./IPhysicalContactTargetSeed";

/**
 * Prepare one body's fit seeds, each selected at a cached interval from its
 * current plans. A support or balance plan applies only at the same step and
 * revision.
 * @param at The body's position in the input.
 */
export function preparePhysicalContactTargetSeed(
  body: IAutoMoviePhysicalSimulationInput.IBody,
  at: number,
  bound: IAutoMovieEnginePhysicalBinding,
): (
  target: IAutoMoviePhysicalSimulationInput.ITarget,
  step: number,
  revision: number,
  scene: Readonly<Record<string, IAutoMoviePoses>>,
) => IAutoMovieResult<IPhysicalContactTargetSeed, IAutoMoviePhysicalSimulationError, null> {
  const root: string = bound.bones[at]![bound.order[at]![0]!]!;
  const kinematic: boolean = body.mode.kind === "kinematic";
  const project = prepareProjectPhysicalTargets(body.profile);
  return (
    target: IAutoMoviePhysicalSimulationInput.ITarget,
    step: number,
    revision: number,
    scene: Readonly<Record<string, IAutoMoviePoses>>,
  ): IAutoMovieResult<IPhysicalContactTargetSeed, IAutoMoviePhysicalSimulationError, null> => {
    const authoredRoot: boolean =
      kinematic ||
      (target.dynamicSegments !== undefined &&
        !target.dynamicSegments.includes(root));
    if (authoredRoot) {
      const previous = body.targets[step - 1];
      if (previous === undefined)
        return refusePhysicalSimulation({
          kind: "target", path: "$input.targets", value: step - 1,
          expected: "a sampled target preceding the first native tracking interval",
          reason: "The contact fit has no preceding authored target to seed its motion.",
          fix: "Provide a target at frame zero and use positive tracking intervals.",
          location: { subject: body.id },
        });
      const preceding = project(previous.segments);
      if (!preceding.success) return { ...preceding, value: null };
      return { success: true, value: {
        targets: target.segments,
        actual: { ...scene[body.id], [root]: target.segments[root]! },
        initial: preceding.value.targets,
      } };
    }

    // Root forces already used these plans earlier in the same substep.
    const balance:
      | IAutoMovieEnginePhysicalBinding.IPlannedRecovery
      | undefined = bound.planned[at]?.plan;
    const support: IAutoMoviePhysicalTargetInterval.IPlan | undefined =
      bound.supportPlanned[at]?.plan;
    const targets: Record<string, IAutoMovieRigidTransform> =
      support?.step === step && support.revision === revision
        ? support.targets
        : balance?.step === step && balance.revision === revision
          ? balance.targets
          : target.segments;
    return { success: true, value: { targets, actual: scene[body.id]!, initial: scene[body.id]! } };
  };
}
