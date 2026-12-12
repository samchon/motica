import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieRandom,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanStandSettle } from "../foot-support/IHumanStandSettle";
import { STAND_SWAY_FREQUENCY } from "./STAND_SWAY_FREQUENCY";
import { prepareSwayStand } from "./prepareSwayStand";

/** Bind the indexed sway streams before the hold duration is known. */
export function prepareStandDisplacement(
  context: IAutoMovieMotionHumanActionContext,
  stand: IHumanStandSettle,
  side: AutoMovieHumanSide,
): IAutoMovieResult<(duration: number) => (t: number) => IAutoMovieVector3, IAutoMovieMotionError, null> {
  const measured: ReturnType<typeof prepareSwayStand> = prepareSwayStand(context, stand, side);
  if (!measured.success) return measured;
  const displace: typeof measured.value = measured.value;
  const across: IAutoMovieRandom = context.random("swayX");
  const along: IAutoMovieRandom = context.random("swayZ");
  return { ...measured, value: bind };

  function bind(duration: number): (t: number) => IAutoMovieVector3 {
    const x: (ratio: number) => number =
      AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(
        across,
        duration,
        STAND_SWAY_FREQUENCY,
      );
    const z: (ratio: number) => number =
      AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(
        along,
        duration,
        STAND_SWAY_FREQUENCY,
      );
    return (t: number): IAutoMovieVector3 => {
      const ratio: number = t / duration;
      return displace(x(ratio), z(ratio));
    };
  }
}
