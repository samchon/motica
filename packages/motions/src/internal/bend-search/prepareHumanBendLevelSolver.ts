import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanBendArmPreset } from "./IHumanBendArmPreset";
import type {
  IHumanBendCarried as ICarried,
} from "./IHumanBendCarried";
import type { IHumanBendChain } from "./IHumanBendChain";
import type { IHumanBendFixed as IFixed } from "./IHumanBendFixed";
import type { IHumanBendMoment as IMoment } from "./IHumanBendMoment";
import type {
  IHumanBendSearchCandidate,
} from "./IHumanBendSearchCandidate";
import type { IHumanBendSearchScore } from "./IHumanBendSearchScore";
import {
  prepareSearchHumanBendSearch,
} from "./prepareSearchHumanBendSearch";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Choose an admitted elbow by target height and its stable tie score. */
export function prepareHumanBendLevelSolver(
  props: IFixed,
  preparePreset: IHumanBendArmPreset,
  value: string,
  segment: string,
  height: (chain: IHumanBendChain, moment: IMoment) => number,
  tied: (moment: IMoment) => (candidate: IHumanBendSearchCandidate) => number,
): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const fallback: ((posture: ICarried) => IAutoMovieVector3) | undefined =
    props.fallback === undefined
      ? undefined
      : preparePreset(props.body, props.side, props.fallback);
  const search: ReturnType<typeof prepareSearchHumanBendSearch> =
    prepareSearchHumanBendSearch(props.body, props.side);
  return (moment: IMoment): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> => {
    const tie: (candidate: IHumanBendSearchCandidate) => number = tied(moment);
    const found: IHumanBendSearchCandidate | string = search(moment)(
      moment,
      (
        chain: IHumanBendChain,
      ): ((
        candidate: IHumanBendSearchCandidate,
      ) => IHumanBendSearchScore) => {
        const held: number = height(chain, moment);
        return (
          candidate: IHumanBendSearchCandidate,
        ): IHumanBendSearchScore => ({
          get overshoot(): number {
            return candidate.overshoot;
          },
          floor: candidate.floor,
          positive: candidate.positive,

          // Metres from the held height; the second key only breaks a tie.
          deviation: Math.abs(candidate.elbow.y - held) + 1e-4 * tie(candidate),
        });
      },
    );
    if (typeof found !== "string" && found.overshoot === 0) return { success: true, value: found.elbow };
    if (fallback !== undefined) return { success: true, value: fallback(moment.posture) };
    return refuseHumanMotion({
      kind: "reach",
      axis: "elbow",
      value,
      feasible: { kind: "alternatives", values: ["natural"] },
      reason: `no elbow place holds the ${props.side} ${segment} for this hand goal: ${
        typeof found === "string"
          ? found
          : "every place leaves a joint out of range or the forearm inside the body"
      }`,
      fix: "leave the elbow natural, or move the target to where the arm can bend to it",
    });
  };
}
