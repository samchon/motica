import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { WALK_TEMPO_HOLD } from "../../walk-tempo/WALK_TEMPO_HOLD";
import { prepareUnevenness } from "../../walk-tempo/walk-clock/prepareUnevenness";
import type { IHumanWalkTiming } from "./IHumanWalkTiming";
import { SWING } from "./SWING";

/**
 * A walk's own step times. Each step lasts the period stretched by its own
 * draw, the stride-time variability of `walkClock` (3 % at novice to 1 % at
 * elite, Hausdorff), held within `WALK_TEMPO_HOLD`, so no two takes or
 * performers step in lockstep. The swing keeps its share of each step.
 */
export function ownTiming(
  context: Pick<IAutoMovieMotionHumanActionContext, "random" | "skill">,
  period: number,
  steps: number,
): IHumanWalkTiming {
  const uneven: (index: number) => number = prepareUnevenness(context, {});
  const lifts: number[] = [];
  const lands: number[] = [];
  let elapsed: number = 0;
  for (let i: number = 0; i < steps; ++i) {
    const duration: number =
      period *
      (1 + Math.max(-WALK_TEMPO_HOLD, Math.min(WALK_TEMPO_HOLD, uneven(i))));
    lifts.push(elapsed);
    lands.push(elapsed + SWING * duration);
    elapsed += duration;
  }
  return { lifts, lands };
}
