import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPose,
  IAutoMovieResult,
} from "@automovie/interface";

import { FIT_CENTRE_PER_DEGREE } from "./FIT_CENTRE_PER_DEGREE";
import { FIT_CONTACT } from "./FIT_CONTACT";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse an infeasible nominal fit by the row it misses most: a hold the
 * holds' residuals name when one is missed, else the angle or the centre.
 */
export function refuse(
  props: IAutoMovieMotionHumanPose.IFit,
  result: IAutoMovieMotionHumanBodyFitTypes.IResult,
  filmTime: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  const contacts: readonly number[] = result.residuals.map(
    (r: IAutoMovieMotionHumanBodyFitTypes.IResidual): number => r.point,
  );
  const worst: number = contacts.reduce(
    (best: number, value: number, i: number): number =>
      value > (contacts[best] ?? -Infinity) ? i : best,
    0,
  );
  const angleWorst: number = result.angles.reduce(
    (best: number, value: number, i: number): number =>
      Math.abs(value) > Math.abs(result.angles[best] ?? 0) ? i : best,
    0,
  );
  const angleMiss: number = Math.abs(result.angles[angleWorst] ?? 0);
  const centreMiss: number = result.centre;
  const missed: string = `contacts ${contacts.map((c: number): string => c.toFixed(2)).join(", ")} mm; angles ${result.angles.map((a: number): string => a.toFixed(2)).join(", ")} degrees; centre ${centreMiss.toFixed(2)} mm`;
  if ((contacts[worst] ?? 0) > FIT_CONTACT)
    return refuseHumanMotion({
      kind: "reach",
      axis: `holds[${worst}]`,
      value: contacts[worst]!,
      reason: `no posture within the joint ranges meets every hold and measured relation together (${missed})`,
      fix: "bring the holds within the body's reach of one another",
    }, filmTime);
  if (props.centre !== undefined && centreMiss > angleMiss * FIT_CENTRE_PER_DEGREE)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "centre.behind",
      value: props.centre.behind.key,
      reason: `the holds leave the centre of mass ${centreMiss.toFixed(1)} mm from its measured place (${missed})`,
      fix: "widen the measured range or move the holds",
    }, filmTime);
  return refuseHumanMotion({
    kind: "parameter",
    axis: `angles[${angleWorst}].degrees`,
    value: props.angles?.[angleWorst]?.degrees.key ?? null,
    reason: `the holds leave the angle ${angleMiss.toFixed(1)} degrees from its measured value (${missed})`,
    fix: "widen the measured range or move the holds",
  }, filmTime);
}
