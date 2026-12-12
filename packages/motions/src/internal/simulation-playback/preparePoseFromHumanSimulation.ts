import type {
  IAutoMoviePhysicalSegment,
  IAutoMoviePose,
} from "@automovie/interface";

import type { IHumanSimulatedPerformer } from "./IHumanSimulatedPerformer";
import type { IHumanSimulationReading } from "./IHumanSimulationReading";

/** Overlay solved bones where the simulation owns them at the sampled time. */
export function preparePoseFromHumanSimulation(
  reading: IHumanSimulationReading,
  { subject, profile, read, frame }: IHumanSimulatedPerformer,
): (t: number, kinematic: IAutoMoviePose) => IAutoMoviePose {
  const { record, start, owned: owner } = reading;
  if (record === null || owner === undefined) {
    // A prefix publishes actual segment frames only. It has no ownership
    // ledger and is never installed as a completed simulation.
    const segments: readonly boolean[] = profile.segments.map(() => true);
    return (t: number, kinematic: IAutoMoviePose): IAutoMoviePose =>
      read(kinematic, frame(t - start), segments);
  }
  const cache = record.simulation.cache;
  const ownership = profile.segments.map(
    ({ bone }: IAutoMoviePhysicalSegment) => owner(subject, bone),
  );
  return (t: number, kinematic: IAutoMoviePose): IAutoMoviePose => {
    const time: number = Math.min(cache.end, Math.max(0, t - start));
    const owned: readonly boolean[] = ownership.map(
      (read): boolean => read(time) !== "authored",
    );
    return owned.every((own: boolean): boolean => !own)
      ? kinematic
      : read(kinematic, frame(time), owned);
  };
}
