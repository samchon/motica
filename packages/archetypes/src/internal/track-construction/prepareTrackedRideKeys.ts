import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieTrackedRide } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * Put one time key at each explicitly authored mark and crossed rail station.
 *
 * @param stations The path's rail station distances, increasing.
 * @param schedule The admitted time marks, starting at zero.
 * @returns The marks with a linearly timed key at each station strictly
 *   crossed between two of them, or a timing finding when the clock cannot
 *   represent a distinct key at every crossed station.
 */
export function prepareTrackedRideKeys(
  stations: readonly number[],
  schedule: readonly IAutoMovieTrackedRide.IMark[],
): AutoMovieArchetype.IAdmission<IAutoMovieTrackedRide.IMark[]> {
  const keys: IAutoMovieTrackedRide.IMark[] = [schedule[0]!];
  const firstAt: (distance: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      stations.length,
      (index: number): number => stations[index]!,
    );
  for (let i: number = 1; i < schedule.length; ++i) {
    const from: IAutoMovieTrackedRide.IMark = schedule[i - 1]!;
    const to: IAutoMovieTrackedRide.IMark = schedule[i]!;
    const low: number = Math.min(from.distance, to.distance);
    const high: number = Math.max(from.distance, to.distance);
    if (high > low) {
      const cuts: number[] = stations
        .slice(firstAt(low), firstAt(high))
        .filter((sample: number): boolean => sample > low);
      if (to.distance < from.distance) cuts.reverse();
      for (const distance of cuts) {
        const ratio: number =
          (distance - from.distance) / (to.distance - from.distance);
        const time: number =
          from.time + ratio * (to.time - from.time);
        if (time <= keys[keys.length - 1]!.time || time >= to.time)
          return refuseArchetypeOperation({
            archetype: "trackedRide",
            kind: "parameter",
            axis: `schedule[${i}].time`,
            value: to.time,
            reason: `Tracked ride schedule[${i}] interval cannot represent its rail station keys`,
            fix: "Increase the interval so all crossed stations have distinct key times.",
            location: { filmTime: time },
          });
        keys.push({ time, distance });
      }
    }
    keys.push(to);
  }
  return { success: true, value: keys };
}
