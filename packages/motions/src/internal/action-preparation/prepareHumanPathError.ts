import type { IAutoMovieRigidTransform } from "@automovie/interface";

import type { IHumanPathKey } from "../prepared-tracks/IHumanPathKey";
import { prepareKeyHumanPath } from "../prepared-tracks/prepareKeyHumanPath";
import { prepareHumanPathDeviation } from "./prepareHumanPathDeviation";

/**
 * How far the curves the evaluator reads through a rigid path's keys lie from
 * the path at a second, in shares of the film's refinement: the larger of the
 * place's and the rotation's.
 */
export function prepareHumanPathError(
  path: (t: number) => IAutoMovieRigidTransform,
  stops?: readonly number[],
): (times: readonly number[]) => (t: number) => number {
  const key: (times: readonly number[]) => IHumanPathKey[] =
    prepareKeyHumanPath(path, stops);
  return (times: readonly number[]): ((t: number) => number) => {
    const deviation: ReturnType<typeof prepareHumanPathDeviation> = prepareHumanPathDeviation(key(times));
    return (t: number): number => deviation(t, path(t));
  };
}
