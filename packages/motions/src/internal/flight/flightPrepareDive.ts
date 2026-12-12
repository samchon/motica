import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepare as prepareHumanFlightDiveLineupPrepare } from "../airborne-motion/prepare-human-flight-dive-lineup/prepare";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { flightPrepareWaterEntry } from "./flightPrepareWaterEntry";

/**
 * Bind dry shape changes from the displayed release to a hands-first entry.
 */
export function flightPrepareDive(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IDive,
): IAutoMovieResult<IAutoMovieMotionHumanFlight.IPreparedDive, IAutoMovieMotionError, null> {
  const prepared: ReturnType<typeof prepareHumanFlightDiveLineupPrepare> =
    prepareHumanFlightDiveLineupPrepare(context, props, (entry: IAutoMovieMotionHumanFlight.IWaterEntry): ReturnType<typeof flightPrepareWaterEntry> =>
      flightPrepareWaterEntry(context, entry),
    );
  if (!prepared.success) return prepared;
  const { entry, prepareLineup }: typeof prepared.value = prepared.value;
  return { ...prepared, value: {
    entry,
    prepareLineup<Instant extends string>(
      lineup: IAutoMovieMotionHumanFlight.IDiveLineup<Instant>,
    ): ReturnType<IAutoMovieMotionHumanFlight.IPreparedDive["prepareLineup"]> {
      const { phases, end, keys }: IAutoMovieMotionHumanFlight.IDiveLineup<Instant> = lineup;
      const timed: IAutoMovieResult<Parameters<typeof prepareLineup>, IAutoMovieMotionError, null> =
        readHumanValidation(context, (): Parameters<typeof prepareLineup> => [
          phases.time(end),
          keys?.map(({ time, posture }: NonNullable<typeof keys>[number]): NonNullable<Parameters<typeof prepareLineup>[1]>[number] => ({
            time: phases.time(time), posture,
          })),
        ]);
      return timed.success ? prepareLineup(...timed.value) : timed;
    },
  } };
}
