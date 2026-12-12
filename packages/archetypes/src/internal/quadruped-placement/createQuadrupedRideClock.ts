import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { prepareCollectedQuadrupedSpeed } from "../quadruped-gait/prepareCollectedQuadrupedSpeed";
import { prepareTimingQuadrupedGaitArchetype } from "../quadruped-gait/prepareTimingQuadrupedGaitArchetype";
import { rangeQuadrupedGaitArchetype } from "../quadruped-gait/rangeQuadrupedGaitArchetype";
import type { IQuadrupedRideClockClock } from "./IQuadrupedRideClockClock";
import type { IQuadrupedRideClockHold } from "./IQuadrupedRideClockHold";
import type { IQuadrupedRideClockPause } from "./IQuadrupedRideClockPause";
import type { QuadrupedRideClockTimingReader } from "./QuadrupedRideClockTimingReader";
import { legIndexQuadrupedRideAdmission } from "./legIndexQuadrupedRideAdmission";

/**
 * Prepare temporal boundary sampling and declared legacy clock continuation.
 *
 * A virtual previous/next landing can lie outside the trajectory. Only its clock
 * context uses the boundary state; its held spatial distance is still read
 * from the unmodified plan at the original landing second by the ride. A
 * selected stride may finish while the legacy Froude/mass/overlap law holds
 * it outside its own measured range. Its endpoint clock continues only while
 * the speed is supported by the immediately neighbouring gait across that
 * legacy edge. Declared speed-availability edges do not grant this rule.
 * Genuine zero-speed ramps keep the existing vMin²/(2a) distance bridge.
 * @param species The ride's private selected table and species identity.
 * @param trajectory The authored rates used only for genuine zero-speed ramps.
 * @param plan The already admitted path and clock interval.
 * @param tempo The animal's normalized declared timing-spread coordinate.
 * @param withers The animal's withers height, metres.
 * @param holds Explicit hoof-clock holds, such as a jump's flight and its
 * approach's stride adjustment, merged with the route pauses.
 * @returns A prepared continuation reader; requested-speed admission is
 * unchanged.
 * @throws {RangeError} If the prepared pause events or holds are inconsistent.
 */
export function createQuadrupedRideClock(
  species: AutoMovieArchetypeQuadruped.ISpecies,
  trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  tempo: number,
  withers: number,
  holds: readonly IQuadrupedRideClockHold[] = [],
): IQuadrupedRideClockClock {
  const start: number = plan.when(0);
  const end: number = plan.when(plan.length);

  /**
   * Finite stopped windows paired by their original trajectory leg, then the
   * explicit hoof-clock holds.
   */
  const paused: IQuadrupedRideClockPause[] = [];
  if (
    trajectory.legs.some(
      (leg: AutoMovieArchetypeTrajectory.Leg): boolean => leg.pause !== undefined,
    )
  ) {
    // The second a plan names, the latest where it names one twice.
    const marked = (label: string): number | undefined => {
      for (let k: number = plan.instants.length - 1; k >= 0; --k)
        if (plan.instants[k]!.label === label) return plan.instants[k]!.time;
      return undefined;
    };
    trajectory.legs.forEach(
      (leg: AutoMovieArchetypeTrajectory.Leg, index: number): void => {
        if (leg.pause === undefined) return;
        const arrival: number | undefined = marked(`stop${index + 1}`);
        const departure: number | undefined = marked(`depart${index + 1}`);
        if (
          arrival === undefined ||
          departure === undefined ||
          departure <= arrival
        )
          throw new RangeError(
            "A quadruped pause requires admitted stop and departure events",
          );
        paused.push({
          start: arrival,
          duration: departure - arrival,
          over: departure - arrival,
          moving: 0,
        });
      },
    );
  }
  for (const hold of holds) {
    const over: number = hold.over ?? hold.duration;
    if (
      over <= 0 ||
      (hold.over === undefined
        ? hold.duration <= 0
        : hold.duration === 0 || hold.duration >= over)
    )
      throw new RangeError(
        "A hoof-clock hold needs a positive span, and a spread hold a clock that still runs",
      );
    paused.push({
      start: hold.start,
      duration: hold.duration,
      over,
      moving: 0,
    });
  }
  paused.sort(
    (a: IQuadrupedRideClockPause, b: IQuadrupedRideClockPause): number => a.start - b.start,
  );
  let held: number = 0;
  for (const pause of paused) {
    pause.moving = pause.start - held;
    held += pause.duration;
  }
  const order: readonly AutoMovieArchetypeQuadrupedGait.Gait[] =
    species.table.order;
  const ranges: readonly AutoMovieArchetypeQuadrupedGait.IRangeResult[] = order.map(
    (gait: AutoMovieArchetypeQuadrupedGait.Gait): AutoMovieArchetypeQuadrupedGait.IRangeResult =>
      rangeQuadrupedGaitArchetype(species, gait, withers),
  );
  function boundaries(pattern: RegExp): number[] {
    const distances: number[] = [];
    for (const instant of plan.instants) {
      if (!pattern.test(instant.label)) continue;
      const state: AutoMovieArchetypeTrajectory.IState = plan.at(instant.time);
      if (state.speed === 0) distances.push(state.distance);
    }
    return distances;
  }
  const departures: number[] = boundaries(/^depart\d*$/);
  const arrivals: number[] = boundaries(/^stop\d*$/);
  function at(t: number): AutoMovieArchetypeTrajectory.IState {
    return plan.at(Math.max(start, Math.min(end, t)));
  }
  function movingAt(t: number): number {
    let elapsed: number = 0;
    for (const pause of paused) {
      if (t <= pause.start) break;
      elapsed +=
          pause.duration * Math.min(1, (t - pause.start) / pause.over);
    }
    return t - elapsed;
  }
  function filmAt(t: number): number {
    let elapsed: number = 0;
    for (const pause of paused) {
      if (t <= pause.moving) break;
        // Inside a spread hold the hoof clock still runs, at (over ??duration) / over of the film's rate.
      const running: number = pause.over - pause.duration;
      if (t < pause.moving + running)
          return (
            t +
            elapsed +
            ((t - pause.moving) * pause.duration) / running
          );
      elapsed += pause.duration;
    }
    return t + elapsed;
  }

  function prepareGaitClock(
      gait: AutoMovieArchetypeQuadrupedGait.Gait,
    ): QuadrupedRideClockTimingReader {
    const index: number = order.indexOf(gait);
    const prepared: ReturnType<typeof prepareTimingQuadrupedGaitArchetype> =
      prepareTimingQuadrupedGaitArchetype(species, gait, tempo, withers);
    // The ride only needs the clocks selected by its stride decisions.
    if (!prepared.success) return (): ReturnType<QuadrupedRideClockTimingReader> => prepared;
    const timing: AutoMovieArchetypeQuadrupedGait.TimingReader = prepared.value;
    const limits: AutoMovieArchetypeQuadrupedGait.IRangeResult | undefined = ranges[index];
    const slower: readonly AutoMovieArchetypeQuadrupedGait.IRangeResult[] = ranges.slice(
      0,
      index,
    );
    const faster: readonly AutoMovieArchetypeQuadrupedGait.IRangeResult[] = ranges.slice(
      index + 1,
    );
    const floor: number | undefined = ranges[0]?.minimum ?? limits?.minimum;
    const departureReach: number | undefined =
        limits === undefined || trajectory.acceleration === undefined
          ? undefined
          : limits.minimum ** 2 / (2 * trajectory.acceleration);
    const arrivalReach: number | undefined =
        limits === undefined || trajectory.deceleration === undefined
          ? undefined
          : limits.minimum ** 2 / (2 * trajectory.deceleration);
    const next: AutoMovieArchetypeQuadrupedGait.Gait | undefined = order[index + 1];
    const enter: IAutoMovieGaitTable.IChange | undefined =
        index < 0 ? undefined : species.table.gaits[gait]?.change;
    const leave: IAutoMovieGaitTable.IChange | undefined =
        next === undefined ? undefined : species.table.gaits[next]?.change;
    if (limits === undefined) {
      const collect: (speed: number) => number =
        prepareCollectedQuadrupedSpeed(species, gait, withers);
      return (t: number): ReturnType<QuadrupedRideClockTimingReader> =>
        timing(collect(at(t).speed));
    }
    return (t: number): ReturnType<QuadrupedRideClockTimingReader> => {
      const state: AutoMovieArchetypeTrajectory.IState = at(t);
      let speed: number = state.speed;
      if (speed < limits.minimum) {
        const departing: boolean =
            departureReach !== undefined &&
            departures.some(
              (distance: number): boolean =>
                state.distance >= distance &&
                state.distance - distance <= departureReach,
            );
        const stopping: boolean =
            arrivalReach !== undefined &&
            arrivals.some(
              (distance: number): boolean =>
                state.distance <= distance &&
                distance - state.distance <= arrivalReach,
            );
        if (departing || stopping) speed = limits.minimum;
          // Below the slowest gait's slowest measured row and above zero, a horse still walks: the slowest gait keeps that row's cadence and shortens its stride, as the halt bridge above does, extended to any slow stretch (provisional; real horses walk slower than the measured rows). A stride caught in a faster gait when the speed falls below every gait's floor bridges to its own boundary, and its next footfall takes the slowest gait.
        const named: boolean =
            trajectory.legs[legIndexQuadrupedRideAdmission(plan, state.distance)]
              ?.gait !== undefined;
        if (speed > 0 && speed < (floor ?? limits.minimum) && (index === 0 || !named))
            speed = limits.minimum;
      }
      if (index >= 0 && (speed < limits.minimum || speed > limits.maximum)) {
        const adjacent: number =
            speed < limits.minimum ? index - 1 : index + 1;
          // A stride keeps its gait to its next footfall: a speed that leaves the gait toward any gait beyond, even past the adjacent one within the stride, holds the gait's boundary clock until the next stride takes the gait the speed calls for.
        const beyond: readonly AutoMovieArchetypeQuadrupedGait.IRangeResult[] =
            speed < limits.minimum ? slower : faster;
        const neighbour: AutoMovieArchetypeQuadrupedGait.IRangeResult | undefined =
            ranges[adjacent] === undefined
              ? undefined
              : beyond.find(
                  (range: AutoMovieArchetypeQuadrupedGait.IRangeResult): boolean =>
                    speed >= range.minimum && speed <= range.maximum,
                );
        const change: IAutoMovieGaitTable.IChange | undefined =
            speed < limits.minimum ? enter : leave;
        if (
            neighbour !== undefined &&
            change !== undefined &&
            change.type !== "speed" &&
            speed >= neighbour.minimum &&
            speed <= neighbour.maximum
          )
            speed = speed < limits.minimum ? limits.minimum : limits.maximum;
      }
      return timing(speed);
    };
  }
  const timing: Record<AutoMovieArchetypeQuadrupedGait.Gait, QuadrupedRideClockTimingReader> = {
    walk: prepareGaitClock("walk"),
    trot: prepareGaitClock("trot"),
    tolt: prepareGaitClock("tolt"),
    pace: prepareGaitClock("pace"),
    runningWalk: prepareGaitClock("runningWalk"),
    rack: prepareGaitClock("rack"),
    foxTrot: prepareGaitClock("foxTrot"),
    pasoLlano: prepareGaitClock("pasoLlano"),
    pasoCorto: prepareGaitClock("pasoCorto"),
    canter: prepareGaitClock("canter"),
    gallop: prepareGaitClock("gallop"),
    passage: prepareGaitClock("passage"),
    piaffe: prepareGaitClock("piaffe"),
    reinBack: prepareGaitClock("reinBack"),
  };
  return {
    start,
    end,
    movingEnd: end - held,
    movingAt,
    filmAt,
    at,
    timing,
  };
}
