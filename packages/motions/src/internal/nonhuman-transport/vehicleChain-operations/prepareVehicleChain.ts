import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionCycle,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieJoint,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieVehicle,
} from "@automovie/interface";

import { refuseVehicleDriveError, type VehicleDriveRefusal } from "../refuseVehicleDrive";

import type { IVehiclePark } from "../IVehiclePark";
import type { IVehicleWindow } from "../IVehicleWindow";
import { findVehicleCrossings } from "../findVehicleCrossings";
import { findVehicleStretchesAbove } from "../findVehicleStretchesAbove";
import { mergeVehicleWindows } from "../mergeVehicleWindows";
import { prepareMonotoneInverse } from "../prepareMonotoneInverse";
import { prepareVehicleParkOffset } from "../prepareVehicleParkOffset";
import { readOrderedMonotoneInverses } from "../readOrderedMonotoneInverses";
import {
  sampleVehicleRollGrid,
  type IPreparedVehicleRoll,
} from "../vehicleRoll";
import {
  prepareVehicleWheelTravel,
  type IPreparedVehicleWheels,
} from "../vehicleWheels";
import { wrapVehicleAngle } from "../wrapVehicleAngle";
import type { IPreparedVehicleChain } from "./IPreparedVehicleChain";
import type { ISegment } from "./prepareVehicleChain-operations/ISegment";
import type { IStill } from "./prepareVehicleChain-operations/IStill";

/**
 * Prepare a chain drive.
 *
 * @param lean The vehicle's lean at a time, degrees, positive to the left.
 */
export function prepareVehicleChain<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  chain: IAutoMovieVehicle.IChain<Link>,
  wheels: readonly IAutoMovieVehicle.IWheel<Link>[],
  rolled: IPreparedVehicleWheels<Link>,
  coasts: readonly IAutoMovieMotionVehicleDrive.ICoast[],
  trajectory: IAutoMovieMotionTrajectory.IPlan,
  cadence: number,
  lean: (t: number) => number,
): IPreparedVehicleChain<Link> | VehicleDriveRefusal {
  const driven: IAutoMovieVehicle.IWheel<Link> = wheels.find(
    (wheel: IAutoMovieVehicle.IWheel<Link>): boolean =>
      wheel.spin === chain.driven,
  )!;
  const developments: number[] = chain.gears
    .map(
      (gear: IAutoMovieVehicle.IGear): number =>
        (2 * Math.PI * driven.radius * gear.chainring) / gear.sprocket,
    )
    .sort((a: number, b: number): number => a - b);
  const joint: IAutoMovieJoint = entity.rig.bones.find(
    (bone: IAutoMovieEntity<Link>["rig"]["bones"][number]): boolean =>
      bone.bone === chain.crank,
  )!.joint;
  const start: number = trajectory.knots[0]!;
  const end: number = trajectory.knots.at(-1)!;
  const edges: number[] = sampleVehicleRollGrid(trajectory.knots);
  const drivenRoll: IPreparedVehicleRoll = rolled.roll(chain.driven);
  const speed: (t: number) => number = drivenRoll.rate;

  // The stretches the crank stands still: authored coasts, then corners
  // leaned at or past the strike angle, each parking the outside pedal down.
  const windows: IVehicleWindow[] = coasts.map(
    (coast: IAutoMovieMotionVehicleDrive.ICoast): IVehicleWindow => ({
      start: trajectory.when(coast.from),
      end: trajectory.when(coast.to),
      target: null,
    }),
  );
  if (chain.strike !== undefined) {
    const strike: number = chain.strike;
    for (const stretch of findVehicleStretchesAbove(
      (t: number): number => Math.abs(lean(t)) - strike,
      edges,
    )) {
      // Leaned left, the right pedal is outside: it is down at whole turns.
      const left: boolean = lean((stretch.start + stretch.end) / 2) > 0;
      windows.push({
        start: stretch.start,
        end: stretch.end,
        target: left ? 0 : 180,
      });
    }
  }
  // The roll at each coast or corner boundary is fixed. Keep it ready for
  // crank sampling and for the inverse searches that locate its instants.
  let wheelAtResume: number = 0;
  let pedalledAtResume: number = 0;
  const still: IStill[] = mergeVehicleWindows(windows).map(
    (window: IVehicleWindow): IStill => {
      const startRoll: number = drivenRoll.at(window.start);
      const endRoll: number = drivenRoll.at(window.end);
      const held: number = pedalledAtResume + (startRoll - wheelAtResume);
      wheelAtResume = endRoll;
      pedalledAtResume = held;
      return { ...window, held, endRoll };
    },
  );
  // The stretches are sorted and disjoint, so the ones a time has entered
  // (`start <= t`) are the first `entered(t)` of them, and one holds `t`
  // while `t < end`.
  const entered: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      still.length,
      (index: number): number => still[index]!.start,
    );
  function stopped(t: number): boolean {
    const count: number = entered(t);
    return count > 0 && t < still[count - 1]!.end;
  }
  function pedalled(t: number, distance?: number): number {
    const window: IStill | undefined = still[entered(t) - 1];
    if (window !== undefined && t < window.end) return window.held;
    const roll: number = distance ?? drivenRoll.at(t);
    return window === undefined ? roll : window.held + (roll - window.endRoll);
  }

  // Gear segments: the gear changes where the wheel's speed crosses the
  // geometric mean of adjacent gears' preferred speeds.
  const thresholds: number[] = developments
    .slice(1)
    .map(
      (development: number, i: number): number =>
        (cadence / 60) * Math.sqrt(development * developments[i]!),
    );
  // The gear a wheel speed is in: the thresholds it has reached.
  const gear: (velocity: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      thresholds.length,
      (index: number): number => thresholds[index]!,
    );
  const edgeSpeeds: number[] = thresholds.length === 0 ? [] : edges.map(speed);
  const shifts: number[] = thresholds.flatMap((level: number): number[] =>
    findVehicleCrossings(
      (t: number): number => speed(t) - level,
      edges,
      (index: number): number => edgeSpeeds[index]! - level,
    ),
  );
  shifts.sort((a: number, b: number): number => a - b);
  const segments: ISegment[] = [];
  let base: number = 0;
  let at: number = pedalled(start);
  for (const [i, segmentStart] of [start, ...shifts].entries()) {
    const segmentEnd: number = shifts[i] ?? end;
    const middle: number = (segmentStart + segmentEnd) / 2;
    const development: number = developments[gear(speed(middle))]!;
    segments.push({ start: segmentStart, development, base, at });
    const endRoll: number = pedalled(segmentEnd);
    base += (endRoll - at) / development;
    at = endRoll;
  }
  const segmentsBy: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      segments.length,
      (index: number): number => segments[index]!.start,
    );
  function turns(t: number, distance?: number): number {
    const clamped: number = Math.min(end, Math.max(start, t));
    const segment: ISegment = segments[segmentsBy(clamped) - 1]!;
    return (
      segment.base +
      (pedalled(clamped, distance) - segment.at) / segment.development
    );
  }

  // Park the outside pedal down using the remaining pedalled angle before
  // each corner. This leaves the crank still during every earlier coast.
  const parks: IVehiclePark[] = [];
  let previous: number = 0;
  let offset: number = 0;
  for (const window of still) {
    const endAngle: number = 360 * turns(window.start);
    if (window.target !== null) {
      const parkStart: number = Math.max(previous, endAngle - 360);
      const span: number = endAngle - parkStart;
      const shortest: number = wrapVehicleAngle(
        window.target - (endAngle + offset),
      );
      if (shortest !== 0) {
        if (span <= 0)
          return refuseVehicleDriveError({
            axis: "trajectory",
            value: window.start,
            feasible: null,
            reason:
              "the crank has no pedalled travel to reach the outside-pedal phase before this corner",
            fix: "give the rider a pedalled lead-in before the corner",
          });
        // The maximum derivative of 10u³ - 15u⁴ + 6u⁵ is 15/8 at u = 1/2.
        const delta: number =
          (15 / 8) * shortest < -span ? shortest + 360 : shortest;
        parks.push({ start: parkStart, end: endAngle, delta });
        offset += delta;
      }
    }
    // The uncorrected angle is constant throughout this window.
    previous = endAngle;
  }
  const parked: (angle: number) => number = prepareVehicleParkOffset(parks);
  function crank(t: number, distance?: number): number {
    const angle: number = 360 * turns(t, distance);
    return angle + parked(angle);
  }

  const instants: IAutoMovieMotionEntityPlan.IInstant[] = [];
  const atStart: number = crank(start);
  const whole: number = crank(end);
  const crankWhen: (value: number) => number = prepareMonotoneInverse(
    crank,
    start,
    end,
    atStart,
    whole,
  );
  const targets: number[] = [];
  for (let k: number = 1; 180 * k <= whole; ++k) targets.push(180 * k);
  readOrderedMonotoneInverses(crank, { start, end, atStart, atEnd: whole }, targets)
    .forEach((time: number, index: number): void => {
      instants.push({
        name: index % 2 === 1 ? "leftTopDeadCentre" : "rightTopDeadCentre",
        time,
      });
    });
  shifts.forEach((time: number, i: number): void => {
    if (!stopped(time)) instants.push({ name: `shift${i + 1}`, time: time });
  });
  for (const window of windows)
    instants.push(
      {
        name: window.target === null ? "coastStart" : "cornerStart",
        time: window.start,
      },
      {
        name: window.target === null ? "coastEnd" : "cornerEnd",
        time: window.end,
      },
    );
  const travel: (degrees: number) => number =
    prepareVehicleWheelTravel(joint);
  return {
    link: chain.crank,
    crank: (t: number, distance?: number): number => travel(crank(t, distance)),
    cycle: AutoMovieEngineMotionCycle.prepareFromTurns({
      name: "crank",
      turns: (t: number): number => crank(t) / 360,
      period: (t: number): number => {
        if (stopped(t)) return Infinity;
        const velocity: number = speed(t);
        return velocity === 0
          ? Infinity
          : developments[gear(velocity)]! / velocity;
      },
      when: (cycles: number): number => crankWhen(cycles * 360),
    }),
    instants,
  };
}
