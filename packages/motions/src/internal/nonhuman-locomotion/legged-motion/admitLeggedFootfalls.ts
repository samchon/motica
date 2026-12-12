import type {
  IAutoMovieGaitTable,
  IAutoMovieMotionLegged,
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";

import { refuseLeggedPosture } from "../refuseLeggedPosture";

/**
 * The first defect of the props, in the order a reader fixes them: the trajectory,
 * the body, the cues and the transition.
 */
export function admitLeggedFootfalls<Gait extends string, Effector extends string>(
  props: IAutoMovieMotionLegged.IProps<Gait, Effector, string>,
): ILeggedRefusal | null {
  const trajectory: IAutoMovieMotionTrajectory.IPlan = props.trajectory;
  if (trajectory.profile === null)
    return trajectory.trajectory.kind === "timed"
      ? refuseLeggedPosture(
          "trajectory",
          trajectory.trajectory.kind,
          "plan the path as a trajectory of legs",
          "a timed trajectory has no speed profile to time strides by",
        )
      : refuseLeggedPosture(
          "trajectory.jerk",
          trajectory.trajectory.jerk,
          "plan the trajectory without a jerk cap",
          "a jerk-capped trajectory has no constant-acceleration speed profile to time strides by",
        );
  const legs: readonly IAutoMovieMotionTrajectory.ILeg[] = (
    trajectory.trajectory as IAutoMovieMotionTrajectory.ITrajectory
  ).legs;
  const backward: number = legs.findIndex(
    (leg: IAutoMovieMotionTrajectory.ILeg): boolean => leg.reverse === true,
  );
  if (backward >= 0 && props.table.backward === undefined)
    return refuseLeggedPosture(
      `trajectory.legs[${backward}].reverse`,
      true,
      "drive the leg forward, or plan a species that backs",
      "the species' gait table names no backward gait to back in",
    );
  const body: IAutoMovieMotionLegged.IBody = props.body;
  if (body.withers <= 0)
    return refuseLeggedPosture(
      "body.withers",
      body.withers,
      "give the withers height in metres",
      "a height is positive",
      { kind: "range", minimum: 0, maximum: null, unit: "m" },
    );
  if (body.hip <= 0)
    return refuseLeggedPosture(
      "body.hip",
      body.hip,
      "give the hip joint's height in metres",
      "a height is positive",
      { kind: "range", minimum: 0, maximum: null, unit: "m" },
    );
  const tempo: number = body.tempo ?? 0;
  if (tempo < -1 || tempo > 1)
    return refuseLeggedPosture(
      "body.tempo",
      tempo,
      "give a tempo from -1 to 1",
      "tempo places the stride time within the table's spread",
      { kind: "range", minimum: -1, maximum: 1, unit: "" },
    );
  const massRule: boolean = Object.values<
    IAutoMovieGaitTable.IGait<Effector, string> | undefined
  >(props.table.gaits).some(
    (gait: IAutoMovieGaitTable.IGait<Effector, string> | undefined): boolean =>
      gait?.change?.type === "mass",
  );
  if (massRule && (body.mass ?? 0) <= 0)
    return refuseLeggedPosture(
      "body.mass",
      body.mass,
      "give the body's mass in kilograms",
      "the table changes gait by a mass scaling law",
      { kind: "range", minimum: 0, maximum: null, unit: "kg" },
    );
  if (props.table.limbs.length === 0)
    return refuseLeggedPosture(
      "table.limbs",
      props.table.limbs,
      "give the table a limb whose contact will be planned",
      "a gait table needs at least one named planting effector",
    );
  const cues: readonly IAutoMovieMotionLegged.ICue<Gait>[] = props.cues ?? [];
  for (let k: number = 0; k < cues.length; ++k) {
    const cue: IAutoMovieMotionLegged.ICue<Gait> = cues[k]!;
    if (props.table.gaits[cue.gait] === undefined)
      return refuseLeggedPosture(
        `cues[${k}].gait`,
        cue.gait,
        "command one of the table's gaits",
        "the table declares no such gait",
      );
    if (cue.end <= cue.start)
      return refuseLeggedPosture(
        `cues[${k}].to`,
        cue.end,
        "end the window after its start",
        "a cue's window ends after it starts",
      );
    if (k > 0 && cue.start < cues[k - 1]!.end)
      return refuseLeggedPosture(
        `cues[${k}].from`,
        cue.start,
        "start the window at or after the previous one's end",
        "cue windows increase and do not overlap",
      );
  }
  for (const field of ["direct", "dissociating"] as const) {
    const strides: number | undefined = props.transition?.[field];
    if (strides !== undefined && strides <= 0)
      return refuseLeggedPosture(
        `transition.${field}`,
        strides,
        "give a positive number of strides",
        "a change takes a positive number of strides",
        { kind: "range", minimum: 0, maximum: null, unit: "strides" },
      );
  }
  return null;
}
