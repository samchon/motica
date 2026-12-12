import {
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionTrajectory,
  IAutoMovieSpeedProfile,
  IAutoMovieVehicle,
} from "@automovie/interface";

import { refuseVehicleDriveError, type VehicleDriveRefusal } from "../refuseVehicleDrive";

import type { IPreparedVehicleOars } from "./IPreparedVehicleOars";
import { prepareRhythm } from "./prepareVehicleOars-operations/prepareRhythm";
import { prepareSlip } from "./prepareVehicleOars-operations/prepareSlip";

/**
 * Prepare oars on a trajectory.
 */
export function prepareVehicleOars<Link extends string>(
  oars: IAutoMovieVehicle.IOars<Link>,
  trajectory: IAutoMovieMotionTrajectory.IPlan,
  rig: IAutoMovieArticulatedRig<Link>,
): IPreparedVehicleOars<Link> | VehicleDriveRefusal {
  if (!(oars.stroke > 0 && Number.isFinite(oars.stroke)))
    return refuseVehicleDriveError({
      axis: "vehicle.oars.stroke",
      value: oars.stroke,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum" },
      reason: "A stroke needs a positive finite path distance.",
      fix: "Give the metres the boat travels in one stroke.",
    });
  const arc: number = oars.catch + oars.finish;
  const drivePart: (rate: number) => number = prepareRhythm(oars.rhythm);
  const catchRatio: (angle: number) => number = prepareSlip(oars.slip.catch);
  const finishRatio: (angle: number) => number = prepareSlip(oars.slip.finish);
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const liftGroups: readonly IAutoMovieVehicle.IOarLift<Link>[] = oars.touch === undefined
    ? oars.lift
    : [{ links: oars.lift, working: 0, touch: oars.touch, clear: oars.clear }];
  const slide: IAutoMovieVehicle.IRowingSlide<Link> | undefined = oars.slide;
  const seats: [Link, number][] = [];
  if (slide !== undefined) {
    if (!(0 < slide.driveEnd && slide.driveEnd <= 1))
      return refuse("driveEnd", slide.driveEnd, "End the leg drive within the drive.", "Use a share greater than zero and at most one.");
    if (!(0 <= slide.recoveryStart && slide.recoveryStart < 1))
      return refuse("recoveryStart", slide.recoveryStart, "Allow time for the seat to return before the catch.", "Use a share from zero to less than one.");
    const seen: Set<Link> = new Set();
    for (const [index, link] of slide.links.entries()) {
      const joint = rig.bones.find((bone) => bone.bone === link)?.joint;
      if (
        seen.has(link) ||
        joint?.type !== "prismatic" ||
        joint.coupling !== undefined ||
        joint.interlock !== undefined ||
        !(joint.limit.min <= 0 && joint.limit.max > 0 && Number.isFinite(joint.limit.max))
      )
        return refuse(`links[${index}]`, link, "Each seat must be free to drive from zero to a finite positive travel.", "Give a distinct uncoupled, unlocked prismatic seat that includes zero and has a positive limit.");
      seen.add(link);
      seats.push([link, joint.limit.max]);
    }
  }
  const instants: IAutoMovieMotionEntityPlan.IInstant[] = [];
  const phases: readonly IAutoMovieSpeedProfile.IPhase[] =
    trajectory.profile?.phases ?? [];
  let phase: number = 0;
  let previous: number = trajectory.knots[0]!;
  for (let k: number = 1; k * oars.stroke <= trajectory.length; ++k) {
    const time: number = trajectory.when(k * oars.stroke);
    while (phase < phases.length && phases[phase]!.end <= previous) ++phase;
    const level: IAutoMovieSpeedProfile.IPhase | undefined = phases[phase];
    // On a level speed phase, distance and time have the same share of a
    // stroke. The drive ends at the existing rhythm's sweep reversal.
    if (
      level !== undefined &&
      level.acceleration === 0 &&
      level.speed > 0 &&
      level.start <= previous &&
      time <= level.end
    ) {
      const drive: number = drivePart((60 * level.speed) / oars.stroke);
      const extraction: number = previous + (time - previous) * drive;
      if (previous < extraction && extraction < time)
        instants.push({ name: `extract${k - 1}`, time: extraction });
    }
    instants.push({ name: `catch${k}`, time });
    previous = time;
  }
  return {
    travels: (
      state: IAutoMovieMotionTrajectory.IState,
    ): Partial<Record<Link, number>> => {
      const turns: number = state.distance / oars.stroke;
      const p: number = turns - Math.floor(turns);
      const drive: number = drivePart((60 * state.speed) / oars.stroke);
      const driving: boolean = p < drive;
      const phase: number = driving ? p / drive : (p - drive) / (1 - drive);
      const turned: number = arc * share(phase);
      const sweep: number = driving
        ? oars.catch - turned
        : -oars.finish + turned;
      // The sweep turned since the catch and still to turn to the finish:
      // the entry and the extraction on the drive, the rise and the descent
      // on the recovery.
      const sinceCatch: number = catchRatio(oars.catch - sweep);
      const sinceFinish: number = finishRatio(sweep + oars.finish);
      const covered: number = Math.min(share(sinceCatch), share(sinceFinish));
      const travels: Partial<Record<Link, number>> = {};
      for (const link of oars.sweep) travels[link] = sweep;
      for (const group of liftGroups) {
        const lift: number = driving
          ? group.working * covered + group.touch * (1 - covered)
          : group.touch + (group.clear - group.touch) * covered;
        for (const link of group.links) travels[link] = lift;
      }
      const feathered: number = driving
        ? 0
        : (oars.feathered ?? 90) * covered;
      for (const link of oars.feather ?? []) travels[link] = feathered;
      if (slide !== undefined && seats.length > 0) {
        const extension: number = driving
          ? share(phase / slide.driveEnd)
          : 1 - share((phase - slide.recoveryStart) / (1 - slide.recoveryStart));
        for (const [link, reach] of seats) travels[link] = reach * extension;
      }
      return travels;
    },
    cycle: AutoMovieEngineMotionCycle.prepareFromTurns({
      name: "stroke",
      turns: (t: number): number => trajectory.at(t).distance / oars.stroke,
      period: (t: number): number => {
        const speed: number = trajectory.at(t).speed;
        return speed === 0 ? Infinity : oars.stroke / speed;
      },
      when: (turns: number): number => {
        const distance: number = turns * oars.stroke;
        return distance > trajectory.length ? Infinity : trajectory.when(distance);
      },
    }),
    instants,
  };

  /** Report the specific timing or joint field that cannot drive a seat. */
  function refuse(
    field: string,
    value: unknown,
    reason: string,
    fix: string,
  ): VehicleDriveRefusal {
    return refuseVehicleDriveError({ axis: `vehicle.oars.slide.${field}`, value, feasible: null, reason, fix });
  }
}
