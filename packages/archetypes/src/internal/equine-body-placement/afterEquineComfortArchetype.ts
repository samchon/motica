import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetypeEquineComfortCue } from "../../animals/AutoMovieArchetypeEquineComfortCue";
import { AutoMovieArchetypeEquineExpression } from "../../animals/AutoMovieArchetypeEquineExpression";
import type { AutoMovieArchetypeEquineExpressionCue } from "../../animals/AutoMovieArchetypeEquineExpressionCue";
import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { afterEquineStanceArchetype } from "../equine-footing/afterEquineStanceArchetype";
import { expandEquineComfortArchetype } from "./expandEquineComfortArchetype";

/** Play acts over a horse's ride after it halts. */
export function afterEquineComfortArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  acts: readonly AutoMovieArchetypeEquineComfortCue.Act[],
): IAutoMovieResult<
  AutoMovieArchetypeEquineExpression.IRide<Id, D>,
  IAutoMovieArchetypeError,
  AutoMovieArchetypeRide.IRide<Id, D>
> {
  function refuse(axis: string, value: unknown, reason: string): IAutoMovieResult.IFailure<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> {
    return {
      success: false,
      value: ride,
      errors: [createArchetypeError({
        kind: "parameter",
        archetype: animal.archetype,
        axis,
        value,
        feasible: null,
        reason,
        fix: "Ask for comfort acts once the horse has halted, each over a positive window, one after another.",
      })],
    };
  }
  const rows: AutoMovieArchetypeEquineStanceCue.Cue[] = [];
  const cues: AutoMovieArchetypeEquineExpressionCue.Cue[] = [];
  let last: number = -Infinity;
  for (const act of [...acts].sort(
    (
      p: AutoMovieArchetypeEquineComfortCue.Act,
      q: AutoMovieArchetypeEquineComfortCue.Act,
    ): number => p.from - q.from,
  )) {
    if (act.seconds <= 0)
      return refuse("seconds", act.seconds, `a ${act.kind} needs a positive window`);
    if (act.from < last)
      return refuse("from", act.from, `the ${act.kind} overlaps the act before it`);
    if (act.from < ride.duration && ride.plan.at(act.from).speed > 0)
      return refuse(
        "from",
        act.from,
        `the ${act.kind} is asked for while the horse is moving`,
      );
    if (act.kind === "paw" && act.strokes <= 0)
      return refuse(
        "strokes",
        act.strokes,
        "pawing takes a positive whole number of strokes",
      );
    expandEquineComfortArchetype(act, rows, cues);
    last = act.from + act.seconds;
  }
  const stood: IAutoMovieResult<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> =
    afterEquineStanceArchetype(animal, ride, rows);
  if (!stood.success) return stood;
  const layered: AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineExpression.IRide<Id, D>> =
    AutoMovieArchetypeEquineExpression.layer(animal, stood.value, cues);
  const warnings: IAutoMovieArchetypeError[] = [...(stood.warnings ?? []), ...(layered.warnings ?? [])];
  const advisory = warnings.length === 0 ? {} : { warnings };
  if (!layered.success) return { ...layered, value: stood.value, ...advisory };
  return {
    success: true,
    value: { ...layered.value, duration: Math.max(layered.value.duration, last) },
    ...advisory,
  };
}
