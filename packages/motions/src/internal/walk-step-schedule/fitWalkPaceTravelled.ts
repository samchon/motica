import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanWalkPace, IAutoMovieResult } from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

import type { IWalkPace } from "./IWalkPace";
import { WALK_PACE_FIRST } from "./WALK_PACE_FIRST";
import { WALK_PACE_FLOOR } from "./WALK_PACE_FLOOR";
import { WALK_PACE_LONGEST } from "./WALK_PACE_LONGEST";
import { prepareWalkPace } from "./prepareWalkPace";

/**
 * The timing of a way set from outside: the asked period, and the fewest
 * steps, at least two, whose closing heel strike comes once the whole way is
 * gone. Search the share at the closing strikes directly; it never falls.
 * Parameter props: The distance, the asked speed, the swing and the period law.
 * Parameter travel: The share of the way gone at a second of the plan.
 * Parameter longest: The longest step, metres.
 * Returns: The timing.
 */
export function fitWalkPaceTravelled(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  props: IAutoMovieMotionHumanWalkPace.IProps,
  travel: (t: number) => number,
  longest: number,
): IAutoMovieResult<IWalkPace, IAutoMovieMotionError, null> {
  const T: number = props.period(
    Math.max(longest, WALK_PACE_FLOOR) / props.speed,
  );
  const complete: number = 1 - 1e-9;
  const opening: number = WALK_PACE_FIRST + props.ratio * T;
  const boundary: number = 1e-9;
  let bound: number = 1;
  let progress: number = travel(bound);
  while (progress < complete && bound < WALK_PACE_LONGEST) {
    bound *= 2;
    progress = travel(bound);
  }
  if (progress < complete)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "station.until",
      value: progress,
      reason: `the station has not reached the route's end after ${bound} s`,
      fix: "shorten the route or divide the station into independently admitted legs",
    }], bound);
  const latest: number = Math.max(
    2,
    Math.ceil((bound - opening) / T - boundary),
  );
  // A completion within the boundary share of a stride keeps that strike.
  // The search returns the last candidate if no earlier strike qualifies.
  const firstClosing: (share: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      latest - 2,
      (index: number): number => travel(opening + (index + 2 + boundary) * T),
    );
  const steps: number = 2 + firstClosing(complete);
  return { success: true, value: prepareWalkPace({ ...props, steps, longest }) };
}
