import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanTrunkRegion } from "../trunk-pose/prepareHumanTrunkRegion";
import type { IHumanClearanceCrownDuckNeed } from "./IHumanClearanceCrownDuckNeed";
import type { IPrepareHumanClearanceCrownOpeningProps } from "./IPrepareHumanClearanceCrownOpeningProps";

/** Hold each solved duck share across adjacent crown samples. */
export function prepareHumanClearanceCrownOpening({
  body,
  position,
  out,
  top,
  outside,
  end,
  samples,
  lead,
  read,
  bow,
  refuse,
}: IPrepareHumanClearanceCrownOpeningProps): IAutoMovieResult<(t: number) => number, IAutoMovieMotionError, null> {
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const crownAt: ReturnType<typeof prepareHumanTrunkRegion> =
    prepareHumanTrunkRegion({ body, region: "crown" });
  function over(posture: IAutoMovieMotionHumanPosture): number {
    const crown: IAutoMovieVector3 = crownAt(posture).point;
    const beyond: number =
      (crown.x - position.x) * out.x + (crown.z - position.z) * out.z;
    return beyond > outside ? -Infinity : crown.y - top;
  }
  const needs: IHumanClearanceCrownDuckNeed[] = [];
  for (let k: number = 0; k <= samples; ++k) {
    const t: number = (k / samples) * end;
    const posture: IAutoMovieMotionHumanPosture = read(t);
    if (over(posture) <= 0) continue;

    // This sample's trials change only the bowing joints' flexion.
    const trial: ReturnType<IPrepareHumanClearanceCrownOpeningProps["bow"]> = bow(
      posture,
    );
    function overAt(ratio: number): number {
      return over(trial(ratio));
    }
    const excess: number = overAt(1);
    if (excess > 0) return refuse(t, excess);
    // The least share that clears, to the sixteen halvings of the share
    // this search has always kept: the bow is opaque here, so no rate of the
    // crown per share scales a film tolerance onto it.
    needs.push({
      at: t,
      ratio: AutoMovieEngineMath.bracketedBisection(
        (ratio: number): boolean => overAt(ratio) > 0,
        0,
        1,
        2 ** -16,
      ),
    });
  }
  // Hold each duck through its adjacent samples and ease it over the lead.
  const spacing: number = end / samples;
  const radius: number = lead + spacing;
  const firstNeeded: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      needs.length,
      (index: number): number => needs[index]!.at,
    );
  const value: (t: number) => number = (t: number): number => {
    const lo: number = firstNeeded(t - radius);
    let most: number = 0;
    for (let i: number = lo; i < needs.length; i++) {
      const need: IHumanClearanceCrownDuckNeed = needs[i]!;
      if (need.at - t > radius) break;
      most = Math.max(
        most,
        need.ratio *
          share(
            Math.min(
              1,
              Math.max(0, (radius - Math.abs(t - need.at)) / lead),
            ),
          ),
      );
    }
    return most;
  };
  return { success: true, value };
}
