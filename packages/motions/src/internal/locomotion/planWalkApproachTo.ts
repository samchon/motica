import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanApproach,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffort,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanStandoff } from "../approach-placement/prepareHumanStandoff";
import { WALK_STRIDE_RANGE } from "../gait-admission/WALK_STRIDE_RANGE";
import { planWalkResult } from "../gait-admission/planWalkResult";
import { modifiers as humanEffortModifiers } from "../human-effort/human-effort/modifiers";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { prepareHumanTrunkRegion } from "../trunk-pose/prepareHumanTrunkRegion";
import type { IPlanWalkApproachToStop as IToStop } from "./IPlanWalkApproachToStop";
import { WALK_APPROACH_CLEARANCE } from "./WALK_APPROACH_CLEARANCE";
import { WALK_ARM_SWING_RANGE } from "./WALK_ARM_SWING_RANGE";
import { WALK_ELBOWS_RANGE } from "./WALK_ELBOWS_RANGE";
import { prepareApproachAbeam } from "./prepareApproachAbeam";
import { prepareWalkClearBetween } from "./prepareWalkClearBetween";
import { walkApproachChest } from "./walkApproachChest";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Plan the walk to the stop place of a target given where it is: the stop,
 * the waypoints, the walk and its one arrival correction.
 */
export function planWalkApproachTo(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanApproach.IParams>,
  gap: number,
  aimed: IAutoMovieMotionHumanApproach.IAim,
  path: readonly IAutoMovieVector3[] = [],
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const p: IAutoMovieMotionHumanApproach.IParams = context.params;
  const target: IAutoMovieMotionTarget = p.target;
  const point: IAutoMovieVector3 = aimed.point;
  const feet: IAutoMovieVector3 = {
    x:
      (context.entry.feet.left.ankle.x + context.entry.feet.right.ankle.x) /
      2,
    y: 0,
    z:
      (context.entry.feet.left.ankle.z + context.entry.feet.right.ankle.z) /
      2,
  };
  const lead: number = walkApproachChest(body);

  // The stop: along the line from the start, or on a named side of a person.
  let stop: IToStop;
  if (p.from === undefined) {
    const standoff: ReturnType<ReturnType<typeof prepareHumanStandoff>> =
      prepareHumanStandoff(context, gap, lead)(feet, point);
    if (!standoff.success) return standoff;
    stop = standoff.value;
  } else {
    if (target.kind !== "person")
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis: "from",
        value: context.params.from,
        reason: `a side is a person's side; this target is a ${target.kind}`,
        fix: "leave side out for a target that is not a person",
      }], 0, point);
    const facing: number =
      (Math.atan2(aimed.normal.x, aimed.normal.z) * 180) / Math.PI;
    const turn: number =
      p.from === "front"
        ? 0
        : p.from === "left"
          ? 90
          : p.from === "right"
            ? -90
            : 180;
    const out: IAutoMovieVector3 = prepareHumanFramePoint({
      origin: { x: 0, y: 0, z: 0 },
      yaw: facing + turn,
    })({ x: 0, y: 0, z: 1 });
    const at: IAutoMovieVector3 = {
      x: point.x + out.x * (gap + lead),
      y: 0,
      z: point.z + out.z * (gap + lead),
    };
    stop = {
      at,
      yaw: (Math.atan2(point.x - at.x, point.z - at.z) * 180) / Math.PI,
    };
  }

  if (target.kind === "person") {
    const clear: ReturnType<ReturnType<typeof prepareWalkClearBetween>> = prepareWalkClearBetween(context)(stop.at, point);
    if (!clear.success) return clear;
  }

  // Walk round people in the way: a waypoint abeam each one the straight leg would pass nearer than the clearance plus their half breadth, on the side that deviates least. The person approached is walked round too when the stop lies on a side of them the straight leg would reach through them.
  const round: string[] = [...(p.avoid ?? [])];
  if (
    p.from !== undefined &&
    target.kind === "person" &&
    !round.includes(target.subject)
  )
    round.push(target.subject);
  const via: IAutoMovieVector3[] = [...path];
  const abeam: ReturnType<typeof prepareApproachAbeam> = prepareApproachAbeam(
    WALK_APPROACH_CLEARANCE + body.measure.chestBreadth / 2,
  );
  const observations: IAutoMovieMotionError[] = [];
  for (const subject of round) {
    const aim: ReturnType<ReturnType<typeof context.prepareAim>> = context.prepareAim({
      kind: "person",
      subject,
      region: "sternum",
    })(context.offset);
    if (!aim.success) return withContactWarnings(aim, { warnings: observations });
    observations.push(...(aim.warnings ?? []));
    const at: IAutoMovieVector3 = aim.value.point;
    const from: IAutoMovieVector3 = via.at(-1) ?? feet;
    const waypoint: IAutoMovieVector3 | undefined = abeam(from, stop.at, at);
    if (waypoint !== undefined) via.push(waypoint);
  }

  const mods: IAutoMovieMotionHumanEffort.IModifiers = humanEffortModifiers(
    p.effort,
  );
  function walkTo(at: IAutoMovieVector3): ReturnType<typeof planWalkResult> {
    return planWalkResult({
      ...context,
      params: {
        to: at,
        face: (Math.atan2(point.x - at.x, point.z - at.z) * 180) / Math.PI,
        ...(via.length === 0 ? {} : { via }),
        ...(p.pace === undefined ? {} : { pace: p.pace }),
        ...(p.manner === undefined ? {} : { manner: p.manner }),
        ...(p.effort === undefined
          ? {}
          : {
              stride: Math.min(
                WALK_STRIDE_RANGE.maximum,
                Math.max(WALK_STRIDE_RANGE.minimum, mods.step),
              ),
              armSwing: Math.min(
                WALK_ARM_SWING_RANGE.maximum,
                Math.max(WALK_ARM_SWING_RANGE.minimum, mods.swing),
              ),
              // The elbow modifier is an outward offset in upper-arm
              // lengths, and an upper arm abducted by an angle carries the
              // elbow out by its length times the angle's sine, so the
              // offset over the upper arm is that sine.
              elbows: Math.min(
                WALK_ELBOWS_RANGE.maximum,
                Math.max(
                  WALK_ELBOWS_RANGE.minimum,
                  (Math.asin(Math.min(1, Math.max(-1, mods.elbow))) * 180) /
                    Math.PI,
                ),
              ),
            }),
      },
    });
  }

  // The gap is a goal on the arriving chest: plan, read where the sternum
  // actually arrives, and move the stop along the line to the target by the
  // gap's error once (the walk's arrival posture, with its lean and its
  // closing step, places the chest a few centimetres off the standing
  // estimate).
  const first: ReturnType<typeof walkTo> = withContactWarnings(walkTo(stop.at), { warnings: observations });
  if (!first.success) return first;
  const initial: IAutoMovieMotionHumanActionPlan = first.value;
  const arrived: IAutoMovieVector3 = prepareHumanTrunkRegion({
    body,
    region: "sternum",
  })(initial.posture(initial.end)).point;
  const error: number =
    Math.hypot(point.x - arrived.x, point.z - arrived.z) - gap;
  if (Math.abs(error) <= 0.002) return first;
  const length: number = Math.hypot(point.x - stop.at.x, point.z - stop.at.z);
  const corrected: ReturnType<typeof walkTo> = walkTo({
    x: stop.at.x + ((point.x - stop.at.x) / length) * error,
    y: 0,
    z: stop.at.z + ((point.z - stop.at.z) / length) * error,
  });
  const warnings: IAutoMovieMotionError[] = [...(first.warnings ?? []), ...(corrected.warnings ?? [])];
  const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (corrected.success) return { ...corrected, ...notes };
  const fallback: IAutoMovieMotionHumanActionPlan = corrected.value ?? initial;
  return {
    ...corrected,
    ...notes,
    value: { ...fallback, events: fallback.events.filter(({ name }) => name !== "arrive") },
  };
}
