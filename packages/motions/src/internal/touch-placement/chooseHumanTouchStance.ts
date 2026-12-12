import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanTouchStanceChoice } from "./IHumanTouchStanceChoice";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Choose among a law's stances, steps, strategies or grips as Algorithm 1 of
 * Vahrenkamp, Asfour and Dillmann 2013 ("Robot placement based on
 * reachability inversion", ICRA, pp. 1970-1975, §V) tests base poses: each
 * pose is tried by solving the arm's inverse kinematics and checking the
 * solution for collision, and the first that passes is returned. The poses
 * tried here are the candidates the law declares, in its order (laws,
 * effector-goals.md, "a declared alternative that reaches"); no
 * reachability map is built or sampled. A candidate's check (`reach`) is
 * the law's own reach and
 * clearance, and a reach refusal it raises is a failed try; the first passing
 * candidate is the choice, and the candidates after it are not tried. A
 * refusal of another kind, or any other error, propagates.
 * Parameter props: The candidates in the law's order and the check of one.
 * Returns: The first candidate's stance that reaches.
 * If none reaches, keep each candidate's original findings in trial order.
 */
export function chooseHumanTouchStance<Candidate, Stance>(
  props: IHumanTouchStanceChoice<Candidate, Stance>,
): IAutoMovieResult<Stance, IAutoMovieMotionError, null> {
  if (props.candidates.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "candidates",
      value: 0,
      reason: "a stance is chosen among at least one candidate",
      fix: "declare the law's candidate stances",
    });
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const candidate of props.candidates) {
    const tried: ReturnType<typeof props.reach> = props.reach(candidate);
    if (tried.success)
      return warnings.length === 0
        ? tried
        : { ...tried, warnings: [...warnings, ...(tried.warnings ?? [])] };
    errors.push(...tried.errors);
    if (tried.warnings !== undefined) warnings.push(...tried.warnings);
    if (tried.errors.some((error: IAutoMovieMotionError): boolean => error.kind !== "reach"))
      break;
  }
  return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
}
