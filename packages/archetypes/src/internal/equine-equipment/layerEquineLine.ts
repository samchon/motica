import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { reportArchetypeRideArticulation } from "../articulated-placement/reportArchetypeRideArticulation";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { EquineLineHeld } from "./EquineLineHeld";
import type { IEquineLineTether } from "./IEquineLineTether";

/**
 * Lay the lead to a held point.
 * @param ride The equid's ride, its lead already on the model; lay the line
 * after any layer that moves the head's contacts.
 * @param lead The lead's held-run contact.
 * @param held Where the held run is at each film second.
 * @param length The line's whole length, metres.
 * @param tether A shorter reach while the line is tied, when present.
 * @returns The ride that reports the held line's reach at each sample.
 */
export function layerEquineLine<Id extends string, D extends string>(
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  lead: Id,
  held: EquineLineHeld<Id, D>,
  length: number,
  tether?: IEquineLineTether,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, D>> {
  if (length <= 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "equine line",
      axis: "length",
      value: length,
      reason: "A line has a positive length",
      fix: "Give the line a positive length in metres.",
    });
  function at(seconds: number): AutoMovieArchetypeRide.ISample<Id, D> {
    const base: AutoMovieArchetypeRide.ISample<Id, D> = ride.at(seconds);
    const resting: AutoMovieArchetype<Id, D> = base.archetype;
    const span: AutoMovieArchetypeSpan.ISpan | undefined = resting.spans.find(
      (each: AutoMovieArchetypeSpan.ISpan): boolean => each.id === lead,
    );
    const label: string = resting.name ?? resting.id;
    if (span === undefined)
      return reportArchetypeRideArticulation(base, resting, [createArchetypeError({
        kind: "parameter",
        archetype: resting.archetype,
        axis: "span",
        value: lead,
        feasible: { kind: "alternatives", values: resting.spans.map((each) => each.id) },
        reason: `${label} has no span "${lead}"`,
        fix: "name one of the spans this archetype declares",
        location: { filmTime: seconds },
      })]);
    if (!resting.affordances.some((each: IAutoMovieAffordance): boolean => each.id === lead))
      return reportArchetypeRideArticulation(base, resting, [createArchetypeError({
        kind: "affordance",
        archetype: resting.archetype,
        axis: "affordance",
        value: lead,
        feasible: { kind: "alternatives", values: resting.affordances.map((each) => each.id) },
        reason: `${label} has no affordance "${lead}"`,
        fix: "name one of the affordances this archetype declares",
        location: { filmTime: seconds },
      })]);
    const point: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(base.placement.rotation),
      AutoMovieEngineVector3.subtract(
        held(seconds, base),
        base.placement.translation,
      ),
    );
    const contacts: IAutoMovieAffordance[] = resting.affordances.map(
      (contact: IAutoMovieAffordance): IAutoMovieAffordance => ({
        ...contact,
        frame: contact.id === lead
          ? { ...AutoMovieArchetypeFrame.copy(contact.frame), translation: point }
          : AutoMovieArchetypeFrame.copy(contact.frame),
      }),
    );
    const laid: AutoMovieArchetype.IAdmission<AutoMovieArchetypeSpan.IState> =
      AutoMovieArchetypeSpan.state(resting.archetype, span, resting.parts, contacts);
    if (!laid.success)
      return reportArchetypeRideArticulation(base, resting, laid.errors.map((finding) => ({
        ...finding,
        location: { filmTime: seconds, ...finding.location },
      })));
    const drawn: number = laid.value.length;
    const bound: number | undefined = tether !== undefined &&
      seconds >= tether.from && seconds < tether.to ? tether.length : undefined;
    const limits: IAutoMovieArchetypeError[] = [];
    if (drawn > length)
      limits.push(createArchetypeError({
        kind: "parameter",
        archetype: resting.archetype,
        axis: "held",
        value: drawn,
        feasible: { kind: "range", minimum: 0, maximum: length, unit: "m" },
        reason: `the line would stretch to ${drawn} m at film second ${seconds}, beyond its ${length} m`,
        fix: "Bring the held point within the line's length of the halter.",
        location: { filmTime: seconds },
      }));
    else if (bound !== undefined && drawn > bound)
      limits.push(createArchetypeError({
        kind: "parameter",
        archetype: resting.archetype,
        axis: "tether",
        value: drawn,
        feasible: { kind: "range", minimum: 0, maximum: bound, unit: "m" },
        reason: `the tied halter is ${drawn} m from the knot at film second ${seconds}, beyond the ${bound} m tether`,
        fix: "Keep the tied head within the tether's reach of the ring, or tie a longer tether.",
        location: { filmTime: seconds },
      }));
    if (limits.length !== 0) return reportArchetypeRideArticulation(base, resting, limits);
    const posed: AutoMovieArchetype<Id, D> = resting.reposed(
      resting.parts,
      contacts.map((contact: IAutoMovieAffordance): IAutoMovieTransform => contact.frame),
    );
    return reportArchetypeRideArticulation(base, posed);
  }
  const value: AutoMovieArchetypeRide.IRide<Id, D> = {
    plan: ride.plan,
    duration: ride.duration,
    instants: ride.instants,
    at,
    frame: (id: Id, seconds: number): IAutoMovieTransform => {
      const sample: AutoMovieArchetypeRide.ISample<Id, D> = at(seconds);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  return { success: true, value };
}
