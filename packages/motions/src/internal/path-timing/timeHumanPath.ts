import type { IHumanPathParameterizationTimed } from "./IHumanPathParameterizationTimed";

/*
 * The time map of a TOPP-RA parameterisation at constant path acceleration
 * over each interval (`ConstAccel::process_internals`,
 * cpp/src/toppra/parametrizer/const_accel.cpp, github.com/hungpham2511/toppra
 * at commit 8a2a9252e42089f1082d8d5d69b9852f32d0b338, MIT, Copyright (c) 2017
 * Hung Pham).
 * Parameter gridpoints: The gridpoints.
 * Parameter parametrization: The squared path velocity at each.
 * Returns: Each gridpoint's instant, its path velocity, and each interval's
 * path acceleration, or undefined when the path cannot be traversed.
 */
export function timeHumanPath(
  gridpoints: readonly number[],
  parametrization: readonly number[],
): IHumanPathParameterizationTimed | undefined {
  const velocities: number[] = parametrization.map((x: number): number =>
    Math.sqrt(x),
  );
  const times: number[] = [0];
  const accelerations: number[] = [];
  for (let i: number = 0; i + 1 < gridpoints.length; ++i) {
    const ds: number = gridpoints[i + 1]! - gridpoints[i]!;
    const speed: number = velocities[i + 1]! + velocities[i]!;
    // A constant-acceleration interval with both ends at rest traverses no
    // distance. A nonfinite sum or elapsed time cannot yield a playback clock.
    if (speed === 0 || !Number.isFinite(speed)) return undefined;
    const next: number = times[i]! + (2 * ds) / speed;
    if (!Number.isFinite(next)) return undefined;
    accelerations.push((parametrization[i + 1]! - parametrization[i]!) / (2 * ds));
    times.push(next);
  }
  return { times, velocities, accelerations };
}
