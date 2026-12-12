import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { HUMAN_TRUNK_NECK_SEAT_COUNT } from "./HUMAN_TRUNK_NECK_SEAT_COUNT";

/**
 * The ring at a height at uniform phases.
 * Parameter neck: The neck chain.
 * Parameter y: Height, mm.
 * Returns: The ring's points.
 */
export function humanTrunkNeckSeatRingAt(
  neck: IAutoMovieLoftChain,
  y: number,
): [number, number, number][] {
  return humanCalibratedValue(AutoMovieEngineLoftChain.ring(
    neck,
    y,
    Array.from(
      { length: HUMAN_TRUNK_NECK_SEAT_COUNT },
      (_: unknown, i: number): number => (2 * Math.PI * i) / HUMAN_TRUNK_NECK_SEAT_COUNT,
    ),
  ));
}
