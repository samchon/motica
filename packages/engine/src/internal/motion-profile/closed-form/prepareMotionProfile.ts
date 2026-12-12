import type { IAutoMovieErrorRange, IAutoMovieMotionProfile, IAutoMovieMotionProfilePendulum, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionProfile } from "../../../motion/AutoMovieEngineMotionProfile";
import type { IAutoMovieEngineKernelError } from "../../../motion/IAutoMovieEngineKernelError";
import { prepareBrakedMotionProfile } from "./prepareBrakedMotionProfile";
import { prepareDampedMotionProfile } from "./prepareDampedMotionProfile";
import { prepareMinimumJerkMotionProfile } from "./prepareMinimumJerkMotionProfile";
import { preparePendulumMotionProfile } from "./preparePendulumMotionProfile";
import { prepareRestMotionProfile } from "./prepareRestMotionProfile";

type Refusal = AutoMovieEngineMotionProfile.ProfileRefusal;

/** Admit a profile's bounds and capture its parameters before sampling. */
export function prepareMotionProfile(
  profile: IAutoMovieMotionProfilePendulum,
): IAutoMovieResult<AutoMovieEngineMotionProfile.IPendulumPlan, IAutoMovieEngineKernelError<Refusal>, null>;
export function prepareMotionProfile(
  profile: IAutoMovieMotionProfile,
): IAutoMovieResult<IAutoMovieMotionProfile.IPlan, IAutoMovieEngineKernelError<Refusal>, null>;
export function prepareMotionProfile(
  profile: IAutoMovieMotionProfile,
): IAutoMovieResult<IAutoMovieMotionProfile.IPlan, IAutoMovieEngineKernelError<Refusal>, null> {
  switch (profile.type) {
    case "minimum-jerk": {
      const { start, end }: typeof profile = profile;
      if (!(end > start && Number.isFinite(end - start)))
        return decline("window", "end", end, {
          kind: "range", minimum: Number.isFinite(start) ? start : null, maximum: null, unit: "s", open: "both",
        }, `a minimum-jerk window ${start} to ${end} s does not end after it starts over a bounded interval`,
        "End the window at a finite second after it starts.");
      return { success: true, value: prepareMinimumJerkMotionProfile({ ...profile }) };
    }
    case "trapezoid":
    case "jerk-limited": {
      const finding: ReturnType<typeof positive> = positive("rate", profile.rate) ??
        positive("acceleration", profile.acceleration) ??
        (profile.type === "jerk-limited" ? positive("jerk", profile.jerk) : null);
      return finding ?? { success: true, value: prepareRestMotionProfile({ ...profile }) };
    }
    case "damped":
      return positive("frequency", profile.frequency, "Hz") ?? { success: true, value: prepareDampedMotionProfile({ ...profile }) };
    case "pendulum": {
      const body: IAutoMovieMotionProfile.IBody = profile.pendulum;
      const finding: ReturnType<typeof positive> = positive("pendulum.mass", body.mass, "kg") ??
        positive("pendulum.moment", body.moment, "kg m²") ??
        positive("pendulum.arm", body.arm, "m");
      if (finding !== null) return finding;
      const reach: number = Math.abs(profile.release - body.rest);
      if (!(reach < 180))
        return decline("libration", "release", profile.release, {
          kind: "range", minimum: body.rest - 180, maximum: body.rest + 180, unit: "degrees", open: "both",
        }, `a release ${reach} degrees from rest is outside the libration well`,
        "Release the pendulum less than 180 degrees from its rest.");
      const value: AutoMovieEngineMotionProfile.IPendulumPlan = preparePendulumMotionProfile({
        ...profile,
        pendulum: { ...profile.pendulum },
      });
      return Number.isFinite(value.period)
        ? positive("period", value.period, "s") ?? { success: true, value }
        : decline("parameter", "period", value.period,
            { kind: "range", minimum: 0, maximum: null, unit: "s", open: "both" },
            "the derived pendulum period exceeds the representable range",
            "Give the pendulum physical parameters with a representable period.");
    }
    case "braked":
      return positive("rate", profile.rate) ?? { success: true, value: prepareBrakedMotionProfile({ ...profile }) };
  }
}

function positive(axis: string, value: number, unit: string = ""): ReturnType<typeof decline> | null {
  return value > 0 ? null : decline("parameter", axis, value,
    { kind: "range", minimum: 0, maximum: null, unit, open: "minimum" },
    `${axis} ${value} must be positive`, `Give ${axis} a positive value.`);
}

function decline(
  cause: Refusal, axis: string, value: number, feasible: IAutoMovieErrorRange, reason: string, fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieEngineKernelError<Refusal>> {
  return { success: false, value: null, errors: [{
    domain: "constraint", kind: "range", severity: "error", cause, axis, path: `$input.${axis}`,
    value, feasible, expected: fix, reason, fix,
  }] };
}
