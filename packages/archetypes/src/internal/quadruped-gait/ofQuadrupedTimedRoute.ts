import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IQuadrupedRideClockHold } from "../quadruped-placement/IQuadrupedRideClockHold";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import type { IQuadrupedTimedCuesCued } from "./IQuadrupedTimedCuesCued";
import type { IQuadrupedTimedRouteRoute } from "./IQuadrupedTimedRouteRoute";
import { rangeQuadrupedGaitArchetype } from "./rangeQuadrupedGaitArchetype";
import { splitQuadrupedTimedCues } from "./splitQuadrupedTimedCues";

/**
 * Admit a route: plan an authored trajectory, or read a planned one with its
 * halts, restarts and stop ramps.
 * @param species The ride's species and table.
 * @param route The authored trajectory, a planned trajectory, or a planned trajectory
 * with named-gait cues (`QuadrupedTimedCues`).
 * @param withers The animal's withers height, metres.
 * @param gait The ride's fixed gait, which names every leg naming none.
 * @returns The plan and its trajectory of legs.
 * Returns trajectory findings in the same form as AutoMovieArchetypeTrajectory.plan.
 */
export function ofQuadrupedTimedRoute(
  species: AutoMovieArchetypeQuadruped.ISpecies,
  route:
    | AutoMovieArchetypeQuadruped.IRideTrajectory
    | AutoMovieArchetypeTrajectory.IPlan
    | IQuadrupedTimedCuesCued,
  withers: number,
  gait?: AutoMovieArchetypeQuadrupedGait.Gait,
): AutoMovieArchetype.IAdmission<IQuadrupedTimedRouteRoute> {
  // The ride's fixed gait names every leg that names none, so each leg states whether its gait is requested or chosen by speed.
  if (gait !== undefined) {
    const result = ofQuadrupedTimedRoute(species, route, withers);
    if (!result.success) return result;
    const named: IQuadrupedTimedRouteRoute = result.value;
    const value: IQuadrupedTimedRouteRoute = {
      ...named,
      trajectory: {
        ...named.trajectory,
        legs: named.trajectory.legs.map(
          (
            leg: AutoMovieArchetypeQuadruped.IRideLeg,
          ): AutoMovieArchetypeQuadruped.IRideLeg =>
            leg.gait === undefined ? { ...leg, gait } : leg,
        ),
      },
    };
    return { success: true, value };
  }
  // A cued timed path is its plan's route with its legs named at the cues.
  if (route.kind === "cued") {
    const result = ofQuadrupedTimedRoute(species, route.plan, withers);
    return result.success
      ? splitQuadrupedTimedCues(result.value, route.cues, species.archetype)
      : result;
  }
  // A timed plan is ridden as given: one leg naming no gait, so each stride's
  // gait follows the plan's speed, and one span at the plan's peak, so the
  // speed admission covers its fastest second.
  // Its halts and restarts at zero-speed marks become `stop<k>` and
  // `depart<k>` instants, and its ramps through the slowest gait's least speed
  // set the rate whose vMin^2/(2a) bridge the clock already keeps for a stop.
  const least: number = rangeQuadrupedGaitArchetype(
    species,
    species.table.order[0]!,
    withers,
  ).minimum;
  const halts: AutoMovieArchetypeTrajectory.IPlan["instants"][number][] = [];
  let ramp: number = Infinity;
  if (route.kind === "plan" && route.trajectory.kind === "timed")
    route.trajectory.samples.forEach(
      (mark: AutoMovieArchetypeTrajectory.ISample, k: number): void => {
        if (route.at(mark.time).speed !== 0) return;
        for (const { label, sign } of [
          { label: "stop", sign: -1 },
          { label: "depart", sign: 1 },
        ]) {
          const near: number = mark.time + sign * 1e-6;
          if (near < 0 || near > route.end || route.at(near).speed === 0)
            continue;
          let edge: number = mark.time;
          while (
            edge + sign * 0.01 >= 0 &&
            edge + sign * 0.01 <= route.end &&
            route.at(edge + sign * 0.01).speed < least
          )
            edge += sign * 0.01;
          const span: number = Math.abs(
            route.at(edge + sign * 0.01).distance -
              route.at(mark.time).distance,
          );
          if (span > 0) ramp = Math.min(ramp, least ** 2 / (2 * span));
          halts.push({ time: mark.time, label: `${label}${k}` });
        }
      },
    );
  // The second a plan that begins standing first departs; its start otherwise.
  const departure: AutoMovieArchetypeTrajectory.IPlan["instants"][number] | undefined =
    halts.find(
      (halt: AutoMovieArchetypeTrajectory.IPlan["instants"][number]): boolean =>
        halt.label.startsWith("depart"),
    );
  const departs: number =
    route.kind === "plan" &&
    route.at(route.when(0) + 1e-6).speed === 0 &&
    departure !== undefined
      ? departure.time
      : route.kind === "plan"
        ? route.when(0)
        : 0;
  const result: AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.IPlan> =
    route.kind === "plan"
      ? {
          success: true,
          value: route.legSpans.length > 0
            ? route
            : {
                ...route,
                instants: [...route.instants, ...halts].sort(
                  (first, second): number => first.time - second.time,
                ),
                legSpans: [{ from: 0, span: route.length, fastest: route.peak }],

                // A standing plan leaves its start at its first departure.
                ...(departs > route.when(0)
                  ? {
                      when: (distance: number): number =>
                        distance <= 0 ? departs : route.when(distance),
                    }
                  : {}),
              },
        }
      : planArchetypeTrajectoryLegs(species.archetype, route);
  if (!result.success) return result;
  const plan: AutoMovieArchetypeTrajectory.IPlan = result.value;
  const trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory =
    route.kind === "plan"
      ? {
          start: {
            x: route.at(0).placement.translation.x,
            z: route.at(0).placement.translation.z,
            heading: 0,
          },
          legs: [{ kind: "straight", length: Math.max(route.length, 1e-9) }],
          ...(route.at(route.when(0)).speed === 0
            ? { startFromStanding: true as const }
            : {}),
          cruise: Math.max(route.peak, 1e-9),
          ...(ramp === Infinity
            ? {}
            : { acceleration: ramp, deceleration: ramp }),
        }
      : route;
  const holds: IQuadrupedRideClockHold[] = [];
  halts.forEach(
    (
      halt: AutoMovieArchetypeTrajectory.IPlan["instants"][number],
      k: number,
    ): void => {
      if (
        halt.label.startsWith("stop") &&
        k + 1 < halts.length &&
        halts[k + 1]!.label.startsWith("depart")
      )
        holds.push({
          start: halt.time,
          duration: halts[k + 1]!.time - halt.time,
        });
    },
  );
  return { success: true, value: { plan, trajectory, holds } };
}
