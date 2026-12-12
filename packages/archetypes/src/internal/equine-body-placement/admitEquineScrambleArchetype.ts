import type { IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeEquineBank } from "../../animals/AutoMovieArchetypeEquineBank";
import { AutoMovieArchetypeEquineScramble } from "../../animals/AutoMovieArchetypeEquineScramble";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Admit a scramble on one trajectory leg. */
export function admitEquineScrambleArchetype(
  archetype: string,
  index: number,
  leg: AutoMovieArchetypeQuadruped.IRideLeg,
  technique: AutoMovieArchetypeEquineScramble.IScramble,
  legs: number,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  footing: AutoMovieArchetypeQuadrupedFooting.IScene | undefined,
  reach: number,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineScramble.IWindow> {
  function refuse(reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: `legs[${index}].equineFootwork`,
      value: null,
      feasible: null,
      reason,
      fix: "Scramble a straight climb over authored footing, steeper than the face's friction holds and no steeper than the technique's bound, in bounds the fores reach, with a run-out leg at its top.",
    });
  }
  if (leg.kind !== "straight" || leg.reverse || (leg.rise ?? 0) <= 0)
    return refuse("A bank scramble needs a straight forward climb");
  if (footing === undefined)
    return refuse("A bank scramble needs the face as authored footing");
  if (index === legs - 1)
    return refuse("A bank scramble needs a run-out leg over the top edge");
  const { friction, bound, entry, exit } = technique;
  if (friction < 0 || technique.source.length === 0)
    return refuse(
      "A bank scramble states the face's friction and its source",
    );
  const grade: number = leg.rise! / leg.length;
  if (grade <= friction)
    return refuse(
      `The face's grade ${grade} is held by its friction ${friction}: the hooves do not slip, so the horse walks up it`,
    );
  if (grade > AutoMovieArchetypeEquineBank.STEEPEST)
    return refuse(
      `The face's grade ${grade} is steeper than a scramble's ${AutoMovieArchetypeEquineBank.STEEPEST}`,
    );
  if (bound <= 0 || bound > leg.length)
    return refuse("A bound covers a positive share of the face");
  if (grade * bound > AutoMovieArchetypeEquineScramble.CLIMB * reach)
    return refuse(
      `A bound climbs ${grade * bound} m, beyond the fores' reach of ${AutoMovieArchetypeEquineScramble.CLIMB * reach} m`,
    );
  const span: AutoMovieArchetypeTrajectory.ILegSpan = plan.legSpans[index]!;
  const from: number = plan.when(span.from);
  const to: number = plan.when(span.from + span.span);
  if (entry <= 0 || exit <= 0 || entry + exit > to - from)
    return refuse(
      "A bank scramble blends in and out over positive blends within the face",
    );
  const count: number = Math.max(1, Math.round(span.span / bound));
  const bounds: number[] = Array.from(
    { length: count + 1 },
    (_: unknown, k: number): number =>
      plan.when(span.from + (span.span * k) / count),
  );
  return {
    success: true,
    value: {
      from,
      to,
      entry,
      exit,
      bounds,
      place: (t: number): IAutoMovieTransform => plan.at(t).placement,
    },
  };
}
