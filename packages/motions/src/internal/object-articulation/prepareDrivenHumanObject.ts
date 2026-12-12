import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { prepareHumanObjectActiveTravel } from "./prepareHumanObjectActiveTravel";
import { readHumanObjectArticulation } from "./readHumanObjectArticulation";

/** Pose a driven prop only at a time with a travel state. */
export function prepareDrivenHumanObject(
  self: IHumanPerformanceState,
  prop: IAutoMovieMotionHumanProp,
): (t: number) => IAutoMovieMotionHumanProp.IPosed | undefined {
  if (prop.articulate === undefined) return (): undefined => undefined;
  const travel: IAutoMovieMotionHumanPerformanceState.IPropState["travel"] =
    prepareHumanObjectActiveTravel(self, prop);
  return (t: number): IAutoMovieMotionHumanProp.IPosed | undefined => {
    const state: Record<string, number> | undefined = travel(t);
    return state === undefined ? undefined : readHumanObjectArticulation(prop, state).value;
  };
}
