import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { createStillArchetypeCaptureSubject } from "./capture-subjects/createStillArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";

/**
 * Rear-access states of every coarse car class, without a performer.
 *
 * @returns One closed/open comparison subject covering rear doors/windows and
 *   each class's load opening.
 * @throws {RangeError} If an opening has no positive travel.
 */
export function archetypeCaptureCarOpenings(): IArchetypeCaptureSubject {
  const selected: ReadonlySet<AutoMovieArchetypeCar.Affordance> = new Set([
    "rearLeftDoor",
    "rearRightDoor",
    "rearLeftWindow",
    "rearRightWindow",
    "boot",
    "slidingDoor",
    "cargoLeftDoor",
    "cargoRightDoor",
    "tailgate",
  ]);
  const members: Record<string, AutoMovieArchetype> = {};
  for (const kind of AutoMovieArchetypeCar.KINDS) {
    const car: Extract<ReturnType<typeof AutoMovieArchetypeCar.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind }, 17));
    const movements: Partial<Record<AutoMovieArchetypeCar.Affordance, number>> =
      {};
    for (const id of selected) {
      if (
        !car.affordances.some(
          (contact: IAutoMovieAffordance): boolean => contact.id === id,
        )
      )
        continue;
      const contact: IAutoMovieAffordance = car.affordance(id);
      if ((contact.travel ?? 0) <= 0)
        throw new RangeError(
          `Car inspection requires the actual ${kind}/${contact.id} travel`,
        );
      movements[id] = contact.travel;
    }
    members[`${kind}-closed`] = car;
    members[`${kind}-open`] = requireArchetypeFixture(car.articulate(movements));
  }
  return createStillArchetypeCaptureSubject(members);
}
