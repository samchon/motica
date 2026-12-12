import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyPaced,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/**
 * Equate Pandolf, Givoni and Goldman's loaded and unloaded metabolic rates.
 *
 * Equation (1977), doi:10.1152/jappl.1977.43.4.577, with firm ground's
 * terrain factor of one. Divide both sides by the performer's mass and
 * cancel the unloaded standing term before solving the speed quadratic.
 */
export function measureCustodyPace(
  mass: number,
  { load, speed, grade = 0 }: IAutoMovieMotionHumanCustody.IPace,
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  root?: IAutoMovieVector3,
): IAutoMovieResult<IAutoMovieMotionHumanCustodyPaced, IAutoMovieMotionError, null> {
  const findings: IHumanMotionAbortProps[] = [];
  if (load < 0) findings.push(invalid("load", load, 0, null, "kg"));
  if (speed <= 0) findings.push(invalid("speed", speed, 0, null, "m/s", "minimum"));
  if (grade < 0 || grade > 25) findings.push(invalid("grade", grade, 0, 25, "%"));
  if (findings.length !== 0) return humanValidationFailure(context, findings, 0, root);
  if (load === 0) return { success: true, value: { speed, share: 1 } };

  const slope: number = 0.35 * grade;
  const unloaded: number = speed * (1.5 * speed + slope);
  const ratio: number = load / mass;
  const moving: number = unloaded / (1 + ratio) - 2 * ratio * ratio;
  if (moving <= 0) {
    const limit: number = AutoMovieEngineMath.bracketedBisection(
      (at: number): boolean => 2 * (1 + at) * at * at < unloaded,
      0,
      Math.sqrt(unloaded / 2),
      Number.EPSILON,
      "lower",
    ) * mass;
    return humanValidationFailure(context, [invalid("load", load, 0, limit, "kg")], 0, root);
  }
  // Rationalizing the positive root avoids cancellation near the load limit.
  const paced: number = (2 * moving) / (slope + Math.sqrt(slope * slope + 6 * moving));
  return { success: true, value: { speed: paced, share: paced / speed } };
}

/** Describe the measured bound of an authored pace input. */
function invalid(
  axis: string,
  value: number,
  minimum: number,
  maximum: number | null,
  unit: string,
  open?: "minimum",
): IHumanMotionAbortProps {
  return {
    kind: "parameter",
    axis,
    value,
    feasible: { kind: "range", minimum, maximum, unit, ...(open === undefined ? {} : { open }) },
    reason: `${axis} cannot be ${value} at this walking rate`,
    fix: maximum === null
      ? `give a ${axis} ${open === undefined ? "at or above" : "above"} ${minimum} ${unit}`
      : `give a ${axis} between ${minimum} and ${maximum} ${unit}`,
  };
}
