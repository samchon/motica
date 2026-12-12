import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import type { ILiftInterval } from "./ILiftInterval";

/**
 * Admit the key clock and collect consecutive full-open windows per stop.
 */
export function prepareLiftSchedule(
  props: AutoMovieArchetypeEnvironment.ILiftProps,
): AutoMovieArchetype.IAdmission<Map<string, ILiftInterval[]>> {
  const errors: IAutoMovieArchetypeError[] = [];
  const keys: readonly AutoMovieArchetypeEnvironment.ILiftKey[] =
    props.schedule;
  if (keys.length < 2 || keys[0]?.seconds !== 0)
    errors.push(...refuseArchetypeOperation({
      archetype: "lift", kind: "parameter", axis: "schedule", value: keys,
      reason: "A lift schedule needs at least two keys and must start at shot second zero.",
      fix: "Start at zero and provide at least two keys.",
    }).errors);
  const byStop: Map<string, ILiftInterval[]> = new Map();
  for (const [i, key] of keys.entries()) {
    const before: AutoMovieArchetypeEnvironment.ILiftKey | undefined =
      keys[i - 1];
    if (!Object.hasOwn(props.stops, key.stop))
      errors.push(...refuseArchetypeOperation({
        archetype: "lift", kind: "parameter", axis: `schedule[${i}].stop`, value: key.stop,
        reason: `Lift schedule key ${i} names an unknown stop: ${key.stop}.`,
        fix: "Choose a declared stop.",
      }).errors);
    if (before !== undefined && key.seconds <= before.seconds)
      errors.push(...refuseArchetypeOperation({
        archetype: "lift", kind: "parameter", axis: `schedule[${i}].seconds`, value: key.seconds,
        reason: `Lift schedule key ${i} at ${key.stop} needs a strictly increasing second.`,
        fix: "Place this key after the preceding key.",
      }).errors);
    if (before === undefined) continue;
    if (
      before.stop !== key.stop &&
      (before.doors !== "closed" || key.doors !== "closed")
    )
      errors.push(...refuseArchetypeOperation({
        archetype: "lift", kind: "parameter", axis: `schedule[${i}].doors`, value: key.doors,
        reason: `Lift travel from ${before.stop} to ${key.stop} requires closed doors at both keys.`,
        fix: "Close the doors before and throughout travel.",
      }).errors);
    if (errors.length !== 0 || before.doors !== "open" || key.doors !== "open") continue;
    const windows: ILiftInterval[] = byStop.get(key.stop) ?? [];
    const previous: ILiftInterval | undefined = windows[windows.length - 1];
    if (previous?.to === before.seconds) previous.to = key.seconds;
    else windows.push({ from: before.seconds, to: key.seconds });
    byStop.set(key.stop, windows);
  }
  return errors.length === 0
    ? { success: true, value: byStop }
    : { success: false, value: null, errors };
}
