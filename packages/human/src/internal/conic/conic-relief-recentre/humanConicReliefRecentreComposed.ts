import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { AutoMovieEngineLoftRelief } from "@automovie/engine";
import type { IAutoMovieLoftRelief } from "@automovie/interface";

import type { AutoMovieHumanConicReliefRecentre } from "../../../generation/AutoMovieHumanConicReliefRecentre";

/**
 * A wall's point with the first `count` nets composed on it, as `AutoMovieEngineLoftReliefCompose.point` composes them.
 */
export function humanConicReliefRecentreComposed(skin: AutoMovieHumanConicReliefRecentre.ISkin, nets: readonly IAutoMovieLoftRelief[], count: number, station: number, phase: number): AutoMovieHumanConicReliefRecentre.V3 {
  const p: AutoMovieHumanConicReliefRecentre.V3 = skin.point(station, phase);
  for (let k: number = 0; k < count; ++k) {
    const h: number = AutoMovieEngineLoftRelief.height(
      nets[k]!,
      station,
      phase,
    )[0];
    if (h === 0) continue;
    const e: readonly number[] = humanCalibratedValue(AutoMovieEngineLoftRelief.along(
      nets[k]!,
      station,
      phase,
    ));
    for (let c: number = 0; c < 3; ++c) p[c]! += h * e[c]!;
  }
  return p;
}
