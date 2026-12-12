import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { interpolateHumanSoftCoordinate } from "./interpolateHumanSoftCoordinate";
import { prepareHumanSoftTrajectorySample } from "./prepareHumanSoftTrajectorySample";
import { readSolvedHumanSoftProp } from "./readSolvedHumanSoftProp";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/** Bind an opening's material vertices to the prepared soft trajectory. */
export function prepareHumanSoftRim(
  state: IHumanPerformanceState,
  subject: string,
  name: string,
): IAutoMovieResult<(t: number) => IAutoMovieVector3[], IAutoMovieMotionError, ((t: number) => IAutoMovieVector3[]) | null> {
  const solved = readSolvedHumanSoftProp(state, subject);
  if (solved.value === null) return noHumanMotionValue(solved);
  const rim: readonly number[] | undefined = solved.value.rims?.get(name);
  if (rim === undefined) {
    const refusal = refuseHumanMotion({
      kind: "affordance",
      axis: "rim",
      value: name,
      feasible: {
        kind: "alternatives",
        values: Array.from(solved.value.rims?.keys() ?? []),
      },
      reason: `the prop ${subject} has no prepared rim named ${name}`,
      fix: "name an opening on the indexed cloth",
    });
    return { ...refusal, errors: [...(!solved.success ? solved.errors : []), ...refusal.errors], warnings: solved.warnings };
  }
  const value = prepareHumanSoftTrajectorySample(
    solved.value,
    (a, b, share): IAutoMovieVector3[] =>
      rim.map((particle: number): IAutoMovieVector3 => {
        const index: number = particle * 3;
        return {
          x: interpolateHumanSoftCoordinate(a[index]!, b[index]!, share),
          y: interpolateHumanSoftCoordinate(a[index + 1]!, b[index + 1]!, share),
          z: interpolateHumanSoftCoordinate(a[index + 2]!, b[index + 2]!, share),
        };
      }),
  );
  return { ...solved, value };
}
