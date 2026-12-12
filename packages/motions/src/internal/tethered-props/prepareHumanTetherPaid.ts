import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanTetherDriven,
} from "@automovie/interface";

import { prepareHumanObjectState } from "../object-articulation/prepareHumanObjectState";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import {
  prepareBeginHumanTether as prepareBegin,
} from "./prepareBeginHumanTether";

/** Read driver travel after the tether's first active articulation. */
export function prepareHumanTetherPaid(
  self: IHumanPerformanceState,
  length: IAutoMovieMotionHumanTetherDriven,
  tied: Pick<IAutoMovieMotionHumanPerformanceState.ITethered, "start">,
  owner: IAutoMovieMotionHumanProp,
  begin: () => number = prepareBegin(self, owner, length.articulation.point),
): (t: number) => number {
  const { point }: IAutoMovieMotionHumanTetherDriven["articulation"] =
    length.articulation;
  const state: ReturnType<typeof prepareHumanObjectState> =
    prepareHumanObjectState(self, owner);
  return (t: number): number =>
    (tied.start ?? begin()) > t ? 0 : (state(t)[point] ?? 0);
}
