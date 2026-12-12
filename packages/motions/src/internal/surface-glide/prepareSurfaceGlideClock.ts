import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import type { ISurfaceGlideClock } from "./ISurfaceGlideClock";
import type { ISurfaceGlideClockInput } from "./ISurfaceGlideClockInput";
import type { ISurfaceGlideSample } from "./ISurfaceGlideSample";
import type { ISurfaceGlideTrajectory } from "./ISurfaceGlideTrajectory";
import { SURFACE_GLIDE_ACQUIRE } from "./SURFACE_GLIDE_ACQUIRE";
import { SURFACE_GLIDE_BRAKE } from "./SURFACE_GLIDE_BRAKE";
import { rampIntegral } from "./prepareSurfaceGlideClock-operations/rampIntegral";

/**
 * Admit and prepare the analytic clock before placing either foot.
 */
export function prepareSurfaceGlideClock(
  params: ISurfaceGlideClockInput,
): IAutoMovieResult<ISurfaceGlideClock, IAutoMovieMotionError, null> {
  const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", params.duration, {
    kind: "range", minimum: 0, maximum: Number.MAX_VALUE, open: "minimum", unit: "s",
  });
  if (!duration.success) return duration;
  const rate: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("speed", params.speed, {
    kind: "range", minimum: 0, maximum: Number.MAX_VALUE, open: "minimum", unit: "m/s",
  });
  if (!rate.success) return rate;
  const end: number = duration.value;
  const speed: number = rate.value;
  const acquire: number = end * SURFACE_GLIDE_ACQUIRE;
  const braking: number = params.stop === true ? end * SURFACE_GLIDE_BRAKE : 0;
  const brakeStart: number = end - braking;
  const brakeSpeed: number = speed * braking;
  const value: ISurfaceGlideClock = {
    end,
    speed,
    acquire,
    braking,
    prepare: (enteredSpeed: number): ISurfaceGlideTrajectory => {
      const gain: number = speed - enteredSpeed;
      return {
        travel: speed * (end - braking / 2) + ((enteredSpeed - speed) * acquire) / 2,
        sample: (t: number): ISurfaceGlideSample => {
          const held: number = Math.min(end, Math.max(0, t));
          const acquired: number = Math.min(1, held / acquire);
          const braked: number =
            braking === 0
              ? 0
              : Math.min(1, Math.max(0, (held - brakeStart) / braking));
          const distance: number =
            enteredSpeed * held +
            gain *
              (acquire * rampIntegral(acquired) + Math.max(0, held - acquire)) -
            brakeSpeed * rampIntegral(braked);
          return { distance, acquired, braked };
        },
      };
    },
  };
  return { success: true, value };
}
