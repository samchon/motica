import { HUMAN_ARM_TRAJECTORY_STEP } from "./HUMAN_ARM_TRAJECTORY_STEP";

/**
 * The frame grid through given instants.
 *
 * Each interval between two consecutive instants is cut into equal pieces no
 * longer than a frame (`HUMAN_ARM_TRAJECTORY_STEP`), so every given instant
 * is itself an instant of the grid, as trajopt imposes a pose term at a
 * timestep (`src/trajopt/problem_description.cpp`; Schulman et al. 2014, IJRR
 * 33:1251, section VII-B). A grid stepped a frame from the first instant would
 * leave a last piece of any length down to zero, whose finite-difference speed
 * grows without bound as it shrinks, so an admission would depend on where the
 * caller's instants fall against the frame. An instant within a nanosecond of
 * the one before it adds no piece.
 * Parameter instants: The instants, seconds, ascending, the first and last the
 * grid's ends.
 * Returns: The grid's instants, ascending.
 */
export function readHumanArmFrameGrid(...instants: readonly number[]): number[] {
  const times: number[] = [instants[0]!];
  for (const end of instants) {
    const start: number = times[times.length - 1]!;
    if (end <= start + 1e-9) continue;
    const pieces: number = Math.max(
      1,
      Math.ceil((end - start) / HUMAN_ARM_TRAJECTORY_STEP - 1e-9),
    );
    for (let j: number = 1; j < pieces; ++j)
      times.push(start + ((end - start) * j) / pieces);
    times.push(end);
  }
  return times;
}
