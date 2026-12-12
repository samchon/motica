import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { readMotionTrajectoryError } from "./readMotionTrajectoryError";

/** Collect authored defects before the planner lays geometry or solves speeds. */
export function readMotionTrajectoryLegErrors(
  trajectory: IAutoMovieMotionTrajectory.ITrajectory,
): IAutoMovieMotionTrajectory.IError[] {
  const { legs, cruise, acceleration, deceleration, transition, jerk, speeds } =
    trajectory;
  const errors: IAutoMovieMotionTrajectory.IError[] = [];
  const add = (
    path: string,
    value: unknown,
    reason: string,
    fix: string,
    feasible?: IAutoMovieMotionTrajectory.IError["feasible"],
  ): void => {
    errors.push(
      readMotionTrajectoryError(`trajectory.${path}`, value, reason, fix, feasible),
    );
  };
  if (legs.length === 0)
    add("legs", legs.length, "A trajectory needs a leg.", "Supply at least one leg.");
  for (const [name, value] of Object.entries({ cruise, acceleration, deceleration, transition, jerk }))
    if (value !== undefined && value <= 0)
      add(name, value, `${name} must be positive.`, `Supply a positive ${name}.`);

  const startSpeed: number = trajectory.startSpeed ?? 0;
  const endSpeed: number = trajectory.endSpeed ?? 0;
  if (startSpeed < 0)
    add("startSpeed", startSpeed, "The start speed must be nonnegative.", "Set a nonnegative start speed.");
  else if (speeds === undefined && cruise > 0 && startSpeed > cruise)
    add("startSpeed", startSpeed, `The start speed exceeds the ${cruise} m/s cruising speed.`, "Start at or below the cruising speed.", { kind: "range", minimum: 0, maximum: cruise, unit: "m/s" });
  if (speeds === undefined && endSpeed < 0)
    add("endSpeed", endSpeed, "The end speed must be nonnegative.", "Set a nonnegative end speed.");
  if (speeds !== undefined) {
    if (trajectory.endSpeed !== undefined)
      add("endSpeed", endSpeed, "With speed marks, the last mark gives the final speed.", "Drop endSpeed and set the last speed mark.");
    if (speeds.length !== legs.length)
      add("speeds", speeds.length, `${legs.length} legs require ${legs.length} speed marks.`, "Supply one speed mark per leg.");
    for (const [index, speed] of speeds.entries())
      if (speed < 0)
        add(`speeds[${index}]`, speed, "Speed marks must be nonnegative.", "Set a nonnegative speed mark.");
  }

  for (const [index, leg] of legs.entries()) {
    const path: string = `legs[${index}]`;
    const size: number = leg.kind === "turn" ? leg.radius : leg.length;
    if (size <= 0)
      add(path, size, "A leg's length or radius must be positive.", "Supply a positive length or radius.");
    if (leg.kind === "turn" && leg.angle === 0)
      add(`${path}.angle`, leg.angle, "A turn must change the heading.", "Give the turn a nonzero angle.");
    if (leg.pause === undefined) continue;
    if (leg.pause <= 0)
      add(`${path}.pause`, leg.pause, "A pause must be positive.", "Give the pause a positive duration or remove it.");
    else if (speeds === undefined)
      add(`${path}.pause`, leg.pause, "A pause needs the leg to end at rest.", "Give the trajectory speed marks with 0 at this leg's end.");
    else if (index === legs.length - 1 || (speeds[index] ?? 0) > 0)
      add(`${path}.pause`, leg.pause, "Only an intermediate leg ending at rest can pause.", "Pause where a leg ends at rest and another follows.");
  }

  if (jerk !== undefined && jerk > 0) {
    const rest: IAutoMovieMotionTrajectory.IError["feasible"] = { kind: "range", minimum: 0, maximum: 0, unit: "m/s" };
    if (startSpeed > 0 && (speeds !== undefined || startSpeed <= cruise))
      add("startSpeed", startSpeed, "A jerk-capped trajectory starts at rest.", "Set startSpeed to 0.", rest);
    const last: number | undefined = speeds === undefined ? endSpeed : speeds.at(-1);
    if (last !== undefined && last > 0)
      add(speeds === undefined ? "endSpeed" : `speeds[${speeds.length - 1}]`, last, "A jerk-capped trajectory ends at rest.", "Set the final speed to 0.", rest);
  }
  return errors;
}
