import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionVehicle,
} from "@automovie/engine";
import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieVector3,
  IAutoMovieVehicleAckermann,
} from "@automovie/interface";

import { refuseVehicleDrive, type VehicleDriveRefusal } from "./refuseVehicleDrive";
import type { IFrame } from "./prepareVehicleSlides-operations/IFrame";
import type { ISlides } from "./prepareVehicleSlides-operations/ISlides";
import type { IWindow } from "./prepareVehicleSlides-operations/IWindow";
import {
  sampleVehicleRollGrid,
  type IVehicleRollGridInput,
} from "./vehicleRoll";

/** Bind each slide to its trajectory knots and both ends of each entry ramp. */
export function prepareVehicleSlides<Link extends string>(
  vehicle: IAutoMovieVehicleAckermann<Link>,
  trajectory: IAutoMovieMotionTrajectory.IPlan,
  slips: readonly IAutoMovieMotionVehicleDrive.ISlip[],
): ISlides | VehicleDriveRefusal | undefined {
  const windows: IWindow[] = [];
  const errors: IAutoMovieMotionVehicleDrive.IError[] = [];
  const knots: number[] = [...trajectory.knots];
  const ideal = AutoMovieEngineMotionVehicle.prepareAckermann(vehicle);
  const grid = sampleVehicleRollGrid(trajectory.knots)
    .map((t) => trajectory.at(t).distance);
  for (const [index, slip] of slips.entries()) {
    if (
      slip.from < (slips[index - 1]?.to ?? 0) ||
      slip.to <= slip.from ||
      slip.to > trajectory.length ||
      slip.ramp < 0
    ) {
      errors.push(...refuseVehicleDrive(
        `slips[${index}]`,
        slip.from,
        "the slide needs an ordered interval on the path and nonnegative ramps",
        "place the slide within the path after the preceding slide",
      ).errors);
      continue;
    }
    if (slip.angle === 0 && !slip.handbrake) continue;
    const read = AutoMovieEngineMotionVehicle.prepareSlip({
      ...vehicle,
      ...slip,
    });
    const ramp = Math.min(slip.ramp, (slip.to - slip.from) / 2);
    const boundaries = [slip.from, slip.from + ramp, slip.to - ramp, slip.to];
    knots.push(...boundaries.map(trajectory.when));
    const stations = [
      ...boundaries,
      ...grid.filter((s) => slip.from < s && s < slip.to),
    ]
      .sort((a, b) => a - b)
      .filter((s, i, all) => i === 0 || s !== all[i - 1]);
    const samples: IFrame[] = [];
    const exceeded: Set<string> = new Set();
    for (const station of stations) {
      const time: number = trajectory.when(station);
      const state = trajectory.at(time);
      const angle =
        ramp === 0
          ? slip.angle
          : slip.angle *
            Math.min(
              1,
              (station - slip.from) / ramp,
              (slip.to - station) / ramp,
            );
      const result = read({ ...state, angle, handbrake: false });
      if (!result.success) {
        for (const error of result.errors) {
          if (exceeded.has(error.cause)) continue;
          exceeded.add(error.cause);
          errors.push({
            ...error,
            path: error.cause === "angle" ? `$input.slips[${index}].angle` : error.path,
            location: { filmTime: time },
            reason: `slide ${index} at ${station} m exceeds its ${error.cause} limit. ${error.reason}`,
          });
        }
        continue;
      }
      const slide = result.value;
      const steer = slide.steer;
      if (Math.abs(steer.mean * vehicle.ratio) > vehicle.lock) {
        if (!exceeded.has("lock")) {
          exceeded.add("lock");
          errors.push(...refuseVehicleDrive(
            `slips[${index}].angle`,
            angle,
            "the countersteer exceeds the steering column lock",
            "reduce the angle or widen the bend",
          ).errors);
        }
        continue;
      }
      if (exceeded.size > 0) continue;
      const baseline = ideal(state);
      if (!baseline.success) {
        for (const error of baseline.errors) {
          if (exceeded.has(error.cause)) continue;
          exceeded.add(error.cause);
          errors.push({ ...error, location: { filmTime: time, ...error.location } });
        }
        continue;
      }
      samples.push({
        angle,
        mean: steer.mean - baseline.value.mean,
        left: steer.left - baseline.value.left,
        right: steer.right - baseline.value.right,
        rolling:
          state.speed === 0
            ? Math.cos((angle * Math.PI) / 180)
            : Math.abs(slide.wheel) / state.speed,
      });
    }
    if (exceeded.size > 0) continue;
    const after = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      stations.length,
      (i) => stations[i]!,
    );
    windows.push({
      from: slip.from,
      to: slip.to,
      locked: slip.handbrake === true,
      at: (s: number): IFrame => {
        const b = Math.min(stations.length - 1, Math.max(1, after(s)));
        const a = b - 1;
        const u = (s - stations[a]!) / (stations[b]! - stations[a]!);
        const first = samples[a]!,
          last = samples[b]!;
        function value(key: keyof IFrame): number {
          return first[key] + u * (last[key] - first[key]);
        }
        return {
          angle: value("angle"),
          mean: value("mean"),
          left: value("left"),
          right: value("right"),
          rolling: value("rolling"),
        };
      },
    });
  }
  if (errors.length > 0) return { success: false, value: null, errors };
  if (windows.length === 0) return undefined;
  const after = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    windows.length,
    (i) => windows[i]!.from,
  );
  function window(s: number): IWindow | undefined {
    const found = windows[after(s) - 1];
    return found && s < found.to ? found : undefined;
  }
  return {
    knots: knots
      .sort((a, b) => a - b)
      .filter((t, i, all) => i === 0 || t !== all[i - 1]),
    frame: (s: number) => window(s)?.at(s),
    factor: (
      centre: IAutoMovieVector3,
      rolling: (s: IVehicleRollGridInput) => number,
    ) => {
      const rear = centre.z + vehicle.rear < vehicle.wheelbase / 2;
      return (s: IVehicleRollGridInput): number => {
        const active = window(s.distance);
        if (!active) return rolling(s);
        if (rear && active.locked) return 0;
        const frame = active.at(s.distance);
        if (frame.angle === 0) return rolling(s);
        const turn = s.reverse ? -s.curvature : s.curvature;
        const longitudinal = frame.rolling - centre.x * turn;
        let rate = Math.abs(longitudinal);
        if (!rear) {
          const admitted = ideal(s);
          if (!admitted.success)
            throw new RangeError(admitted.errors[0]!.reason, { cause: admitted.errors });
          const base: typeof admitted.value = admitted.value;
          const steer =
            centre.x > 0
              ? base.left + frame.left
              : base.right + frame.right;
          rate = Math.abs(longitudinal / Math.cos((steer * Math.PI) / 180));
        }
        return Math.hypot(rate, s.grade) / Math.hypot(1, s.grade);
      };
    },
  };
}
