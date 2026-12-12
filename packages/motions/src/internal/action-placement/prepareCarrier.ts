import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieMotionHumanActionKey,
  IAutoMovieIntent,
  IAutoMovieMotionHumanSegment,
  IAutoMovieScheduleEntry,
} from "@automovie/interface";

import { prepareReadHumanEntry } from "../human-performance-reading/prepareReadHumanEntry";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { ICarrier } from "./ICarrier";
import { carrier } from "./carrier";
import { prepareAdmitStart } from "./prepareAdmitStart";
import { prepareFindEnteredHumanSegment } from "./prepareFindEnteredHumanSegment";

/**
 * An intent follows its performer's last placed action whenever it starts,
 * which ends where the schedule ended it; one performed over an action rides
 * the one that carries the body at its start.
 */
export function prepareCarrier(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  intent: IAutoMovieIntent,
  before: IAutoMovieScheduleEntry | undefined,
  over: boolean,
): (start: number) => IAutoMovieResult<ICarrier, IAutoMovieMotionError, null> {
  const name: AutoMovieMotionHumanActionKey = intent.capability;
  if (over) {
    const admit: ICarrier["admit"] = prepareAdmitStart(name, undefined, 0);
    const entered: ReturnType<
      typeof prepareFindEnteredHumanSegment<IAutoMovieMotionHumanSegment>
    > = prepareFindEnteredHumanSegment(person.segments);
    return (start: number): IAutoMovieResult<ICarrier, IAutoMovieMotionError, null> => {
      const found = carrier(entered, intent, start);
      if (!found.success) return found;
      return {
        success: true,
        value: { previous: found.value, admit, entry: prepareReadHumanEntry(person, found.value) },
      };
    };
  }
  const previous: IAutoMovieMotionHumanSegment | undefined =
    person.segments.at(-1);
  if (previous !== undefined && before !== undefined)
    previous.end = self.clipped[before.index] ?? before.end;
  const followed: ICarrier = {
    previous,
    admit: prepareAdmitStart(name, previous, previous?.entryTime ?? 0),
    entry: prepareReadHumanEntry(person, previous),
  };
  return () => ({ success: true, value: followed });
}
