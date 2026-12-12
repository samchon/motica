import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieHumanArmBreadth,
  IAutoMovieHumanSectionSource,
  IAutoMovieViewOutline,
} from "@automovie/interface";

import { humanSiteControlsOutline } from "../../calibration/site-controls/humanSiteControlsOutline";
import { humanResultFailure } from "../../result/humanResultFailure";
import { humanResultContext } from "../../result/humanResultContext";

/** Read the selected source's outward support using the common scalar owner. */
export function humanArmBreadthMaximum(
  input: IAutoMovieHumanSectionSource,
  side: "left" | "right",
  domain: IAutoMovieHumanArmBreadth.Domain,
): IAutoMovieHumanArmBreadth.IMaximumResult {
  const quarter: 1 | 3 = side === "left" ? 3 : 1;
  const sign: 1 | -1 = side === "left" ? -1 : 1;
  const pole: IAutoMovieHumanSectionSource["pole"] = input.pole;
  const ends: IAutoMovieViewOutline.IEnds =
    pole === undefined
      ? {}
      : pole.end === "both"
        ? { bottom: pole.bottom, top: pole.top }
        : pole.end === "bottom"
          ? { bottom: pole.station }
          : { top: pole.station };
  const curveResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(
      humanSiteControlsOutline(input, quarter),
      ends,
    );
  if (!curveResult.success) return curveResult;
  const curve: IAutoMovieViewOutline.IOutline = curveResult.value;
  if (
    domain[0] < curve.domain[0] ||
    domain[1] > curve.domain[1] ||
    domain[1] <= domain[0]
  )
    return humanResultFailure(
      "Deltoid source domain lies outside its original curve",
      "$input.domain",
      domain,
      "a domain inside the deltoid source outline",
    );
  const stations: number[] = [
    domain[0],
    domain[1],
    ...curve.knots.map(
      (k: (typeof curve.knots)[number]): number => k.station,
    ),
    ...AutoMovieEngineViewOutline.criticalStations(curve),
  ].filter((s: number): boolean => s >= domain[0] && s <= domain[1]);
  // The domain's ends lead the stations, so the first reading replaces both.
  let radius: number = -Infinity;
  let station: number = domain[0];
  for (const s of stations) {
    const sample: ReturnType<typeof AutoMovieEngineViewOutlineRead.value> =
      AutoMovieEngineViewOutlineRead.value(curve, s);
    if (!sample.success)
      return humanResultContext(sample, `Deltoid source support at ${s}`);
    const value: number = sample.value;
    if (sign * value > radius) {
      radius = sign * value;
      station = s;
    }
  }
  return { success: true, value: { radius, station } };
}
