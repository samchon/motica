import { AutoMovieArchetypeEquineBank } from "../../animals/AutoMovieArchetypeEquineBank";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Admit a slide on one trajectory leg. */
export function admitEquineBankArchetype(
  archetype: string,
  index: number,
  leg: AutoMovieArchetypeQuadruped.IRideLeg,
  technique: AutoMovieArchetypeEquineBank.ISlide,
  legs: number,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  footing: AutoMovieArchetypeQuadrupedFooting.IScene | undefined,
  behind: number,
  tail: AutoMovieArchetypeEquineBank.ITail,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineBank.IWindow> {
  function refuse(reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: `legs[${index}].equineFootwork`,
      value: null,
      feasible: null,
      reason,
      fix: "Slide a straight descent over authored footing, steeper than the face's friction holds and no steeper than the technique's bound, with a run-out leg at its foot.",
    });
  }
  if (leg.kind !== "straight" || leg.reverse || (leg.rise ?? 0) >= 0)
    return refuse("A bank slide needs a straight forward descent");
  if (footing === undefined)
    return refuse("A bank slide needs the face as authored footing");
  if (index === legs - 1)
    return refuse("A bank slide needs a run-out leg at the face's foot");
  const { friction, entry, exit } = technique;
  if (friction < 0 || technique.source.length === 0)
    return refuse("A bank slide states the face's friction and its source");
  const grade: number = -leg.rise! / leg.length;
  if (grade <= friction)
    return refuse(
      `The face's grade ${grade} is held by its friction ${friction}: the hooves do not slide, so the horse walks down it`,
    );
  if (grade > AutoMovieArchetypeEquineBank.STEEPEST)
    return refuse(
      `The face's grade ${grade} is steeper than a slide's ${AutoMovieArchetypeEquineBank.STEEPEST}`,
    );
  const span: AutoMovieArchetypeTrajectory.ILegSpan = plan.legSpans[index]!;
  // The horse sits once its hindquarters and tail are over the face, and is risen by the foot.
  const from: number = plan.when(
    span.from + Math.min(span.span, AutoMovieArchetypeEquineBank.REAR * Math.abs(behind)),
  );
  const to: number = plan.when(span.from + span.span);
  if (entry <= 0 || exit <= 0 || entry + exit > to - from)
    return refuse(
      "A bank slide sits and rises over positive blends within the face, once the hindquarters are over it",
    );
  // The trunk turns nose-up about the root, which lowers the tail's end by its distance behind the root; the sit stops where the end keeps `CLEAR` over the face the body is aligned with.
  const reach: number = Math.hypot(tail.end.y, tail.end.z);
  const clear: number = tail.radius + AutoMovieArchetypeEquineBank.CLEAR;
  const sit: number =
    clear >= tail.end.y
      ? 0
      : Math.min(
          AutoMovieArchetypeEquineBank.SIT,
          ((Math.atan2(tail.end.z, tail.end.y) +
            Math.acos(Math.min(1, clear / reach))) *
            180) /
            Math.PI,
        );
  return { success: true, value: { from, to, entry, exit, sit } };
}
