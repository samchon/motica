import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanKeyedSupportContact } from "./IHumanKeyedSupportContact";
import type { IPrepareHumanKeyedSupportFlight as IFlight } from "./IPrepareHumanKeyedSupportFlight";
import { prepareHumanKeyedSupportContactParameter as parameter } from "./prepareHumanKeyedSupportContactParameter";

/**
 * Admit a keyed support's flights on its clock, in time order: each lands
 * after it takes off, overlaps no other, holds no bearing contact, and leaves
 * from a contact that ends at its take-off onto one that starts at its
 * landing.
 */
export function prepareHumanKeyedSupportFlights<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  phases: IAutoMovieMotionHumanPhases<Instant>,
  flights: readonly IAutoMovieMotionHumanBase.ISupportFlight<Instant>[],
  contacts: readonly IHumanKeyedSupportContact[],
): IAutoMovieResult<readonly IFlight[], IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const admitted: IFlight[] = [];
  for (const [index, flight] of flights.entries()) {
    const start: number = phases.time(flight.start);
    const end: number = phases.time(flight.end);
    if (!(start < end)) {
      errors.push(...parameter(
        context, `flights[${index}]`, [start, end],
        "a flight must land after it takes off",
        "name a landing instant after the take-off",
        start,
      ).errors);
      continue;
    }
    admitted.push({ index, start, end });
  }
  admitted.sort((a: IFlight, b: IFlight): number => a.start - b.start);
  for (const [i, flight] of admitted.entries()) {
    const axis: string = `flights[${flight.index}]`;
    const before: IFlight | undefined = admitted[i - 1];
    if (before !== undefined && flight.start < before.end) {
      errors.push(...parameter(
        context, axis, [flight.start, flight.end],
        `the flight overlaps flights[${before.index}]`,
        "land each flight before the next takes off",
        flight.start,
      ).errors);
      continue;
    }
    const bearing: IHumanKeyedSupportContact | undefined = contacts.find(
      (contact: IHumanKeyedSupportContact): boolean =>
        contact.start < flight.end && flight.start < contact.end,
    );
    if (bearing !== undefined) {
      errors.push(...parameter(
        context, axis, [flight.start, flight.end],
        `contacts[${bearing.index}] bears inside the flight`,
        "end every contact at the take-off and start the landing's at the landing",
        Math.max(flight.start, bearing.start),
      ).errors);
      continue;
    }
    if (!contacts.some((contact: IHumanKeyedSupportContact): boolean => contact.end === flight.start))
      errors.push(...parameter(
        context, axis, flight.start,
        "no contact ends at the take-off, so nothing launches the flight",
        "end the take-off's contacts at the flight's start",
        flight.start,
      ).errors);
    if (!contacts.some((contact: IHumanKeyedSupportContact): boolean => contact.start === flight.end))
      errors.push(...parameter(
        context, axis, flight.end,
        "no contact starts at the landing, so nothing catches the flight",
        "start the landing's contacts at the flight's end",
        flight.end,
      ).errors);
  }
  return errors.length === 0
    ? { success: true, value: admitted }
    : { success: false, value: null, errors };
}
