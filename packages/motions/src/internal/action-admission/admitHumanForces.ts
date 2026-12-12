import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";


/**
 * Refuse a force whose window leaves the motion or that acts on the performer.
 */
export function admitHumanForces(
  name: string,
  part: IAutoMovieMotionHumanPreparedPart,
  subject: string,
  end: number,
): IAutoMovieMotionError | undefined {
  for (const [j, force] of part.forces.entries()) {
      if (force.start < 0 || force.start > force.end || force.end > end)
        return toHumanMotionError({
          kind: "parameter",
          axis: `${name}.forces[${j}]`,
          value: { from: force.start, to: force.end },
          feasible: { kind: "range", minimum: 0, maximum: end, unit: "s" },
          reason: `the force acts from ${force.start} s to ${force.end} s of a ${end} s motion`,
          fix: "give the force a window within the motion, its end at or after its start",
        });
      if (force.subject === subject)
        return toHumanMotionError({
          kind: "parameter",
          axis: `${name}.forces[${j}].subject`,
          value: force.subject,
          reason: `the force acts on "${force.subject}", the performer exerting it`,
          fix: "name the partner the force acts on",
        });
  }
  return undefined;
}
