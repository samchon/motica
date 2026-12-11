import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanBendArmPreset } from "./IHumanBendArmPreset";
import type {
  IHumanBendCarried as ICarried,
} from "./IHumanBendCarried";
import type { IHumanBendFixed as IFixed } from "./IHumanBendFixed";
import type { IHumanBendGoal as IGoal } from "./IHumanBendGoal";
import type { IHumanBendPlaced as IPlaced } from "./IHumanBendPlaced";
import type {
  IHumanBendSearchCandidate,
} from "./IHumanBendSearchCandidate";
import { humanBendSearchStrained } from "./humanBendSearchStrained";
import {
  prepareSearchHumanBendSearch,
} from "./prepareSearchHumanBendSearch";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the arm and placed body before reading candidate wrist goals. */
export function prepareHumanBendStrainSolver(
  { body, side, fallback }: IFixed,
  preparePreset: IHumanBendArmPreset,
): (placed: IPlaced, shared: boolean) => (goal: IGoal) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const preset: ((posture: ICarried) => IAutoMovieVector3) | undefined =
    fallback === undefined ? undefined : preparePreset(body, side, fallback);
  const search: ReturnType<typeof prepareSearchHumanBendSearch> =
    prepareSearchHumanBendSearch(body, side);
  const rank = (): typeof humanBendSearchStrained => humanBendSearchStrained;
  return (placed: IPlaced, shared: boolean) => {
    const sweep: ReturnType<typeof search> = search(placed, shared);
    const hint: IAutoMovieVector3 | undefined = shared
      ? preset?.(placed.posture)
      : undefined;
    return (goal: IGoal): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> => {
      const found: IHumanBendSearchCandidate | string = sweep(goal, rank);
      if (typeof found !== "string" && found.overshoot === 0) return { success: true, value: found.elbow };
      if (hint !== undefined) return { success: true, value: { ...hint } };
      if (preset !== undefined) return { success: true, value: preset(placed.posture) };
      return refuseHumanMotion({
        kind: "reach",
        axis: "elbow",
        value: side,
        reason: `no elbow place reaches the ${side} hand: ${
          typeof found === "string"
            ? found
            : "every place leaves a joint out of range or the forearm inside the body"
        }`,
        fix: "move the target to where the arm can bend to it: nearer the shoulder's side and off the body",
      });
    };
  };
}
