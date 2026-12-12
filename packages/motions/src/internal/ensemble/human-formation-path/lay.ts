import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
  AutoMovieEngineMotionTrajectory,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFormationHeading,
  IAutoMovieMotionHumanFormationPath,
  IAutoMovieMotionHumanFormationSpeed,
  IAutoMovieMotionTrajectory,
  IAutoMovieResult,
  IAutoMovieSpeedProfile,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILaid as IHumanFormationPathLaid } from "./ILaid";
import type { ILayResult } from "./ILayResult";
import type { IStretch } from "./IStretch";
import type { IStretchLeg } from "./IStretchLeg";
import { normalizeHeading } from "./normalizeHeading";
import { normalizeSpeed } from "./normalizeSpeed";
import { refuse } from "./refuse";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/*
 * A path frame laid out on the film clock: where its origin is and which way it
 * faces at any second, read in closed form.
 *
 * The origin's distance along the path comes from the engine's speed profile
 * (`AutoMovieEngineMotionTrajectory.speedProfile`, P13, one owner of travel timing): a single cruising speed is
 * one stretch that accelerates, cruises and brakes to a stop at the path's end;
 * speed marks are held stretches and constant-rate changes at the frame's
 * acceleration, the last speed held until the frame brakes onto the end. The
 * heading is the path's direction, turned at each corner linearly in distance
 * over `turn` metres centred on the corner (at most half of either neighbouring
 * stretch), so it is continuous; a fixed heading is kept as given.
 */

/**
 * Lay a path frame out.
 *
 * @param frame The path frame.
 * @param acceleration Its acceleration and braking, metres per second
 * squared.
 * @param turn Metres of path over which its heading turns at a corner.
 * @returns The laid frame or the finding and any speed-profile prefix.
 */
export function lay(
  frame: IAutoMovieMotionHumanFormationPath,
  acceleration: number,
  turn: number,
): IAutoMovieResult<IHumanFormationPathLaid, IAutoMovieMotionError, IHumanFormationPathLaid | null> {
  // The stretches: each corner, its arc distance and the heading of the stretch it starts.
  const corners: readonly IAutoMovieVector3[] = frame.via;
  const legs: IStretchLeg[] = [];
  let total: number = 0;
  for (let i: number = 0; i + 1 < corners.length; ++i) {
    const dx: number = corners[i + 1]!.x - corners[i]!.x;
    const dz: number = corners[i + 1]!.z - corners[i]!.z;
    const length: number = Math.hypot(dx, dz);
    if (length < 1e-9) continue;
    legs.push({
      from: corners[i]!,
      dx: dx / length,
      dz: dz / length,
      start: total,
      length,
      heading: (Math.atan2(dx, dz) * 180) / Math.PI,
    });
    total += length;
  }
  if (legs.length === 0)
    return refuse(
      "frame.via",
      corners.length,
      "a path frame needs two distinct corners",
      "give the path at least two corners apart",
    );
  // Each stretch with the half length its corners turn over, toward the next
  // stretch and from the one before.
  const stretches: IStretch[] = legs.map(
    (here: IStretchLeg, k: number): IStretch => ({
      ...here,
      halfNext:
        k + 1 < legs.length
          ? Math.min(turn / 2, here.length / 2, legs[k + 1]!.length / 2)
          : undefined,
      halfBefore:
        k > 0
          ? Math.min(turn / 2, here.length / 2, legs[k - 1]!.length / 2)
          : undefined,
    }),
  );

  // The profile: one cruise to a stop, or the marks held and changed at the frame's rates.
  const start: number = frame.start ?? 0;
  const profiled: IAutoMovieSpeedProfile.IStretchPlan[] = [];
  const speed: IAutoMovieMotionHumanFormationSpeed = normalizeSpeed(
    frame.speed,
  );
  if (speed.type === "cruise") {
    if (speed.speed <= 0)
      return refuse(
        "frame.speed",
        speed.speed,
        "a cruising speed is positive",
        "give a positive speed",
      );
    profiled.push({
      kind: "distance",
      length: total,
      speed: 0,
      cap: speed.speed,
    });
  } else {
    let v: number = 0;
    let t: number = start;
    let covered: number = 0;
    for (const mark of speed.marks) {
      if (mark.speed < 0)
        return refuse(
          "frame.speed.marks",
          mark.speed,
          "a mark's speed is nonnegative",
          "give a speed of at least 0",
        );
      if (mark.time < t - 1e-9)
        return refuse(
          "frame.speed.marks",
          mark.time,
          `the mark at ${mark.time} s comes before the change before it ends at ${t.toFixed(3)} s`,
          "space the marks so each change ends before the next begins",
        );
      if (mark.time > t + 1e-9) {
        profiled.push({ kind: "seconds", duration: mark.time - t, speed: v });
        covered += v * (mark.time - t);
        t = mark.time;
      }
      const change: number = Math.abs(mark.speed - v) / acceleration;
      if (change > 0) {
        profiled.push({
          kind: "seconds",
          duration: change,
          speed: mark.speed,
        });
        covered += ((v + mark.speed) * change) / 2;
        t += change;
      }
      v = mark.speed;
    }
    if (covered > total + 1e-9)
      return refuse(
        "frame.speed.marks",
        covered,
        `the marks carry the frame ${covered.toFixed(2)} m along a ${total.toFixed(2)} m path`,
        "lengthen the path or end the marks sooner",
      );
    if (v > 0) {
      const left: number = total - covered;
      if (v * v > 2 * acceleration * left + 1e-9)
        return refuse(
          "frame.speed.marks",
          v,
          `at ${v} m/s the frame needs ${((v * v) / (2 * acceleration)).toFixed(2)} m to stop and has ${left.toFixed(2)} m`,
          "lengthen the path, or end the marks at a lower speed",
        );
      profiled.push({ kind: "distance", length: left, speed: 0, cap: v });
    }
  }
  const planned =
    AutoMovieEngineMotionTrajectory.speedProfile({
      start,
      speed: 0,
      acceleration,
      deceleration: acceleration,
      stretches: profiled,
    });
  const locate = (source: IAutoMovieMotionTrajectory.IError): IAutoMovieMotionError =>
    toHumanMotionError({
      kind: "parameter",
      axis: "frame.speed",
      value: source.value,
      feasible: source.feasible,
      reason: source.reason,
      fix: source.fix,
      source,
    }, start, corners[0], source.severity);
  const warnings = planned.warnings === undefined
    ? {}
    : { warnings: planned.warnings.map(locate) };
  const profile = planned.value;
  if (profile === null) {
    if (planned.success) throw new Error("An admitted formation path must provide a speed profile.");
    return { success: false, value: null, errors: planned.errors.map(locate), ...warnings };
  }
  const heading: IAutoMovieMotionHumanFormationHeading = normalizeHeading(
    frame.heading,
  );

  // The stretch at a distance: the last that has started.
  const started: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  > = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    stretches.length,
    (index: number): number => stretches[index]!.start,
  );
  function stretchAt(s: number): number {
    return Math.max(0, started(s) - 1);
  }
  function blend(a: number, b: number, u: number): number {
    return a + AutoMovieEngineMath.wrapDegrees(b - a) * u;
  }
  // The heading at a distance: the stretch's, blended across each corner.
  function along(s: number): number {
    const k: number = stretchAt(s);
    const here: IStretch = stretches[k]!;
    if (here.halfNext !== undefined) {
      const next: IStretch = stretches[k + 1]!;
      const half: number = here.halfNext;
      if (half > 0 && s > next.start - half)
        return blend(
          here.heading,
          next.heading,
          (s - (next.start - half)) / (2 * half),
        );
    }
    if (here.halfBefore !== undefined) {
      const before: IStretch = stretches[k - 1]!;
      const half: number = here.halfBefore;
      if (half > 0 && s < here.start + half)
        return blend(
          before.heading,
          here.heading,
          (s - (here.start - half)) / (2 * half),
        );
    }
    return here.heading;
  }
  const headingAt: (s: number) => number =
    heading.type === "along" ? along : (): number => heading.heading;
  const value: IHumanFormationPathLaid = {
    length: planned.success ? total : Math.min(total, profile.length),
    end: profile.end,
    at: (t: number): ILayResult => {
      const s: number = Math.min(total, profile.at(t).distance);
      const here: IStretch = stretches[stretchAt(s)]!;
      const into: number = s - here.start;
      return {
        at: {
          x: here.from.x + here.dx * into,
          y: 0,
          z: here.from.z + here.dz * into,
        },
        heading: headingAt(s),
      };
    },
  };
  return planned.success
    ? { success: true, value, ...warnings }
    : { success: false, value, errors: planned.errors.map(locate), ...warnings };
}
