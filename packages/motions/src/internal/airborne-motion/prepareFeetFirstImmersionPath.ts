import { AutoMovieEngineMotionBallistic } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { ZERO } from "../reference-frames/ZERO";
import { feetFirstImmersionUnreachable } from "./feetFirstImmersionUnreachable";
import { prepareHumanFlightFeetFirstWaterEntry } from "./prepareHumanFlightFeetFirstWaterEntry";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Solve the gate in local height, then sample its contact on the placed clock. */
export function prepareFeetFirstImmersionPath(
  release: number,
  origin: IAutoMovieVector3,
  drop: number,
  velocity: IAutoMovieVector3,
  acceleration: number,
): ReturnType<Parameters<typeof prepareHumanFlightFeetFirstWaterEntry>[3]> {
  const gravity: IAutoMovieVector3 = { x: 0, y: -acceleration, z: 0 };
  const duration: number | null = AutoMovieEngineMotionBallistic.prepareGate(
    gravity,
    0,
    {
      centre: { x: 0, y: -drop, z: 0 },
      normal: { x: 0, y: -1, z: 0 },
      radius: Infinity,
    },
    Infinity,
  )(ZERO, { x: 0, y: velocity.y, z: 0 });
  if (duration === null) return feetFirstImmersionUnreachable(drop);
  const time: number = release + duration;
  if (time <= release) return feetFirstImmersionUnreachable(time);
  const leg: ReturnType<typeof AutoMovieEngineMotionBallistic.prepareFlight> =
    AutoMovieEngineMotionBallistic.prepareFlight({
      projectile: { origin, velocity, gravity },
      radius: 0,
      scope: { start: release, end: time },
    });
  if (!leg.success) return {
    success: false,
    value: null,
    errors: leg.errors.map((source) => toHumanMotionError({
      kind: "reach", axis: "water", value: source.value,
      reason: source.reason, fix: source.fix, source,
    })),
  };
  const at: AutoMovieEngineMotionBallistic.IFlightLeg["at"] = leg.value.at;
  const hit: AutoMovieEngineMotionBallistic.IFlightLegState = at(
    time - release,
  );
  if (hit.velocity.y >= 0) return feetFirstImmersionUnreachable(hit.velocity.y);
  return { success: true, value: {
    time,
    hips: hit.position,
    velocity: hit.velocity,
    hipsAt: (t: number): IAutoMovieVector3 =>
      t === time ? hit.position : at(t - release).position,
  } };
}
