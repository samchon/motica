import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IQuadrupedTimedCuesCue } from "./IQuadrupedTimedCuesCue";
import type { IQuadrupedTimedCuesCut } from "./IQuadrupedTimedCuesCut";
import type { IQuadrupedTimedRouteRoute } from "./IQuadrupedTimedRouteRoute";
import { distanceQuadrupedTimedCues } from "./distanceQuadrupedTimedCues";
import { fastestQuadrupedTimedCues } from "./fastestQuadrupedTimedCues";

/**
 * Split a timed route's one leg at its cues' distances, naming each cued
 * leg's gait and lead.
 * @param route The route `QuadrupedTimedRoute.of` read from the plan.
 * @param cues The requests.
 * @param archetype The archetype's name, for a refusal.
 * @returns The route with one leg per cued or uncued stretch, and its leg
 * spans with each stretch's fastest speed.
 * Reports a cue that is empty, runs backward or overlaps the one before.
 */
export function splitQuadrupedTimedCues(
  route: IQuadrupedTimedRouteRoute,
  cues: readonly IQuadrupedTimedCuesCue[],
  archetype: string,
): AutoMovieArchetype.IAdmission<IQuadrupedTimedRouteRoute> {
  const plan: AutoMovieArchetypeTrajectory.IPlan = route.plan;
  const cuts: IQuadrupedTimedCuesCut[] = [];
  let last: number = -Infinity;
  for (const cue of cues) {
    if (cue.to <= cue.from || cue.from < last)
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype,
        axis: "trajectory",
        value: cue.from,
        feasible: null,
        reason: `the ${cue.gait} cue from ${cue.from} s to ${cue.to} s is empty, runs backward or overlaps the cue before it`,
        fix: "Give each cue a later end than its start, in order, without overlap.",
      });
    last = cue.to;
    cuts.push({
      from: distanceQuadrupedTimedCues(plan, cue.from),
      to: distanceQuadrupedTimedCues(plan, cue.to),
      cue,
    });
  }
  const legs: AutoMovieArchetypeQuadruped.IRideLeg[] = [];
  const spans: AutoMovieArchetypeTrajectory.IPlan["legSpans"][number][] = [];
  let at: number = 0;
  function add(to: number, cue?: IQuadrupedTimedCuesCue): void {
    if (to <= at) return;
    legs.push({
      kind: "straight",
      length: to - at,
      ...(cue === undefined ? {} : { gait: cue.gait }),
      ...(cue?.lead === undefined ? {} : { lead: cue.lead }),
    });
    spans.push({
      from: at,
      span: to - at,
      fastest: fastestQuadrupedTimedCues(plan, at, to),
    });
    at = to;
  }
  for (const cut of cuts) {
    add(cut.from);
    add(cut.to, cut.cue);
  }
  add(plan.length);
  const value: IQuadrupedTimedRouteRoute = {
    ...route,
    plan: { ...plan, legSpans: spans },
    trajectory: { ...route.trajectory, legs },
  };
  return { success: true, value };
}
