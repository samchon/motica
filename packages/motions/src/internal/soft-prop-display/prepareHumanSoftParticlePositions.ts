import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { interpolateHumanSoftCoordinate } from "./interpolateHumanSoftCoordinate";
import { prepareHumanSoftTrajectorySample } from "./prepareHumanSoftTrajectorySample";
import { readSolvedHumanSoftProp } from "./readSolvedHumanSoftProp";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/** Sample the prepared trajectory by film time, interpolating ordered particle positions. */
export function prepareHumanSoftParticlePositions(
  state: IHumanPerformanceState,
  subject: string,
): IAutoMovieResult<(t: number) => number[], IAutoMovieMotionError, ((t: number) => number[]) | null> {
  const solved = readSolvedHumanSoftProp(state, subject);
  if (solved.value === null) return noHumanMotionValue(solved);
  const value = prepareHumanSoftTrajectorySample(
    solved.value,
    (a, b, share): number[] =>
      Array.from(a, (value: number, index: number): number =>
        interpolateHumanSoftCoordinate(value, b[index]!, share),
      ),
  );
  return { ...solved, value };
}
