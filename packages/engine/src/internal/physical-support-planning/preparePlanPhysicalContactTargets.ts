import type {
  IAutoMovieLinearizePhysicalTargetRows,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePlanPhysicalContactTargets,
  IAutoMoviePoses,
  IAutoMovieResult,
  IAutoMovieSolvePhysicalArticulationTargets,
} from "@automovie/interface";

import type {
  AutoMovieEnginePhysics,
} from "../../physics/AutoMovieEnginePhysics";
import {
  prepareInitialPhysicalContactTargets,
} from "../physical-contact-targets/prepareInitialPhysicalContactTargets";
import {
  preparePhysicalContactTargetBones,
} from "../physical-contact-targets/preparePhysicalContactTargetBones";
import {
  preparePhysicalContactTargetRows,
} from "../physical-contact-targets/preparePhysicalContactTargetRows";
import {
  prepareLinearizePhysicalTargetRows,
} from "../physical-joint-targets/prepareLinearizePhysicalTargetRows";
import {
  prepareSolvePhysicalArticulationTargets,
} from "../physical-joint-targets/prepareSolvePhysicalArticulationTargets";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import { mapAvailableResult } from "../validation-shared/mapAvailableResult";

export function preparePlanPhysicalContactTargets(
  fixed: AutoMovieEnginePhysics.IPlanPhysicalContactTargetsFixed,
): (
  input: Omit<
    IAutoMoviePlanPhysicalContactTargets.IInput,
    keyof AutoMovieEnginePhysics.IPlanPhysicalContactTargetsFixed
  >,
) => IAutoMovieResult<IAutoMoviePlanPhysicalContactTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMoviePlanPhysicalContactTargets.IResult | null> {
  const profile: IAutoMoviePhysicalProfile | undefined = fixed.profiles[fixed.body];
  if (profile === undefined)
    return () => refusePhysicalSimulation({
      kind: "body", path: "$input.body", value: fixed.body,
      expected: "a declared physical profile for the contact targets",
      reason: `Contact fitting has no profile for ${fixed.body}.`,
      fix: "Provide the physical profile of the body whose targets need fitting.",
      location: { subject: fixed.body },
    });
  const bonesOf = preparePhysicalContactTargetBones(
    profile,
    fixed.selfAvoidance,
  );
  const seed = prepareInitialPhysicalContactTargets(profile, fixed.body);
  const rowsOf = preparePhysicalContactTargetRows(fixed);
  return (
    moment: Omit<
      IAutoMoviePlanPhysicalContactTargets.IInput,
      keyof AutoMovieEnginePhysics.IPlanPhysicalContactTargetsFixed
    >,
  ): IAutoMovieResult<IAutoMoviePlanPhysicalContactTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMoviePlanPhysicalContactTargets.IResult | null> => {
  /*
   * Fit one body's contact, support, floor and avoidance goals at its actual
   * root. An external receiver stays at the simultaneous actual placement.
   */
    const staged = rowsOf(moment, () => seed(moment));
    if (!staged.success) return staged;
    const prepared = staged.value;
    const bones: readonly string[] = bonesOf(moment);
    if (!bones.length)
      return { success: true, value: { targets: prepared.initial, residuals: {} } };
    const result =
    prepareSolvePhysicalArticulationTargets({ profile, bones })({
      targets: prepared.initial,
      iterations: prepared.iterations,
      tolerance: prepared.tolerance,
      measure: (poses: IAutoMoviePoses): number[] =>
        prepared.rows.flatMap(
          (row: IAutoMovieLinearizePhysicalTargetRows.IRows): number[] =>
            row.measure(poses),
        ),
      linearize: prepareLinearizePhysicalTargetRows(prepared.rows),
    });
    return mapAvailableResult(
      result,
      (fitted: IAutoMovieSolvePhysicalArticulationTargets.IResult): IAutoMoviePlanPhysicalContactTargets.IResult => {
        const residuals: Map<string, number> = new Map();
        for (const entry of [...prepared.bindings, ...prepared.points])
          residuals.set(entry.id, Math.hypot(...entry.rows.measure(fitted.targets)));
        return {
          targets: fitted.targets,
          residuals: Object.fromEntries(residuals),
        };
      },
    );
  };
}
