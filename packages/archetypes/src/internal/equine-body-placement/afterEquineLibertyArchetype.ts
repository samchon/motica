import type { IAutoMovieArchetypeError, IAutoMovieResult, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeEquineLibertyCue } from "../../animals/AutoMovieArchetypeEquineLibertyCue";
import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";
import { AutoMovieArchetypeEquineStance } from "../../animals/AutoMovieArchetypeEquineStance";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { planQuadrupedLateralRestArchetype } from "../articulated-placement/planQuadrupedLateralRestArchetype";
import { planQuadrupedRestArchetype } from "../quadruped-anatomy/planQuadrupedRestArchetype";
import { restedEquineLibertyArchetype } from "../quadruped-placement/restedEquineLibertyArchetype";
import type { EquineLibertyRestClip } from "./EquineLibertyRestClip";
import type { EquineLibertyRestSample } from "./EquineLibertyRestSample";

/** Play liberty rows and an optional recline over a horse's ride after it halts. */
export function afterEquineLibertyArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  rows: readonly AutoMovieArchetypeEquineStanceCue.Cue[],
  recline?: AutoMovieArchetypeEquineLibertyCue.IRecline,
): IAutoMovieResult<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> {
  const stood: IAutoMovieResult<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> =
    rows.length === 0
      ? { success: true, value: ride }
      : AutoMovieArchetypeEquineStance.after(animal, ride, rows);
  if (recline === undefined) return stood;
  const stance: AutoMovieArchetypeRide.IRide<Id, D> = stood.value;
  const errors: IAutoMovieArchetypeError[] = stood.success ? [] : [...stood.errors];
  const last: number = Math.max(
    ride.duration,
    ...rows.map(
      (row: AutoMovieArchetypeEquineStanceCue.Cue): number =>
        row.from + row.entry + row.hold + row.exit,
    ),
  );
  if (recline.from < last)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: animal.archetype,
      axis: "from",
      path: "$input.from",
      value: recline.from,
      feasible: null,
      reason: `a recline starts once the horse has halted and its rows have ended, at ${last} s`,
      fix: "Start the recline after the ride's halt and the last row.",
    }));
  if (errors.length !== 0)
    return { success: false, value: stance, errors, warnings: stood.warnings };
  const halt: AutoMovieArchetypeRide.ISample<Id, D> = ride.at(ride.duration);
  const params = restedEquineLibertyArchetype(
    animal,
    halt.placement,
    recline.rest,
  );
  if (!params.success) return { ...params, value: stance, warnings: stood.warnings };
  const prepared =
    recline.lateral === undefined
      ? planQuadrupedRestArchetype(animal, params.value)
      : planQuadrupedLateralRestArchetype(animal, params.value, recline.lateral);
  const warnings: IAutoMovieArchetypeError[] = [...(stood.warnings ?? []), ...(prepared.warnings ?? [])];
  const advisory = warnings.length === 0 ? {} : { warnings };
  if (prepared.value === null) return { ...prepared, value: stance, ...advisory };
  const clip: EquineLibertyRestClip<Id, D> = prepared.value;
  const from: number = recline.from;
  function at(seconds: number): AutoMovieArchetypeRide.ISample<Id, D> {
    if (seconds < from) return stance.at(seconds);
    const local: number = Math.min(clip.duration, seconds - from);
    const shown: EquineLibertyRestSample<Id, D> = clip.sample(local);
    return {
      archetype: shown.animal,
      // A sternal rest poses its parts in place; a lateral rest adds a rigid placer.
      placement:
        shown.kind === "lateral"
          ? AutoMovieArchetypeFrame.compose(halt.placement, shown.placement)
          : AutoMovieArchetypeFrame.copy(halt.placement),
      trajectory: ride.plan.at(Math.min(seconds, ride.duration)),
    };
  }
  const instants: AutoMovieArchetypeRide.IRideInstant[] = [
    ...stance.instants,
    ...Object.entries(clip.events).map(
      ([label, seconds]: [string, number]): AutoMovieArchetypeRide.IRideInstant => ({
        label: `rest:${label}`,
        time: recline.from + seconds,
      }),
    ),
  ].sort((p: AutoMovieArchetypeRide.IRideInstant, q: AutoMovieArchetypeRide.IRideInstant): number => p.time - q.time);
  const value: AutoMovieArchetypeRide.IRide<Id, D> = {
    plan: ride.plan,
    duration: Math.max(stance.duration, recline.from + clip.duration),
    instants,
    at,
    frame: (id: Id, seconds: number): IAutoMovieTransform => {
      const sample: AutoMovieArchetypeRide.ISample<Id, D> = at(seconds);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  return prepared.success
    ? { success: true, value, ...advisory }
    : { success: false, value, errors: prepared.errors, ...advisory };
}
