import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieVector3,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IWalkStationPlan } from "../walk-tempo/IWalkStationPlan";
import type { WalkStationHorizontalPoint } from "../walk-tempo/WalkStationHorizontalPoint";
import { prepareWalkPaced } from "../walk-tempo/prepareWalkPaced";
import type { IPrepareWalkStationStretch as IStretch } from "./IPrepareWalkStationStretch";
import { WALK_STATION_CRUISE } from "./WALK_STATION_CRUISE";
import { WALK_STATION_FASTEST } from "./WALK_STATION_FASTEST";
import { WALK_STATION_GAIN } from "./WALK_STATION_GAIN";
import { WALK_STATION_SAMPLES } from "./WALK_STATION_SAMPLES";
import { WALK_STATION_STEP } from "./WALK_STATION_STEP";
import { WALK_STATION_TICK } from "./WALK_STATION_TICK";
import { WALK_STATION_TICKS } from "./WALK_STATION_TICKS";
import type { WalkStationHorizontalRoot } from "./WalkStationHorizontalRoot";
import { prepareWalkStationSecondAt as prepareSecondAt } from "./prepareWalkStationSecondAt";
import { prepareWalkStationWay as prepareWay } from "./prepareWalkStationWay";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A stepping plan walked to keep station on a moving point: a formation's slot,
 * a steered trajectory, or a person followed. While the point moves, the walker's
 * speed along its own way follows the point's, and once the point has stopped
 * it walks the rest of its way at its own pace.
 *
 * Followers match a leader's speed: the follower's acceleration is proportional
 * to the difference of the two speeds, `a = c (v_point - v_walker)` with `c` =
 * `GAIN` (Rio, Rhea and Warren 2014, J Vis 14(2):4, Table 1; fitted between 1
 * and 4 m of gap). Formations are kept the same way, each member steering to
 * its own place relative to a reference (Balch and Arkin 1998; Reynolds 1999's
 * offset pursuit), so a slot is followed as a leader is. A walker sets off as
 * the point does, slows where it slows and stands while it stands, and after a
 * change of the point's speed by `dv` the gap has changed by `dv / c`. The law
 * holds the gap, it does not close it: what is left of the way when the point
 * has stopped, or from the place where the plan's own stop begins, is walked on
 * the plan's own clock, whose rate comes to 1 by the same first-order law, so
 * the walker stops as its own gait stops.
 *
 * The point's speed is the length it travels between readings `STEP` apart, and
 * no more than `FASTEST` times the gait's own cruising speed is matched: a
 * walker that cannot keep up falls behind and arrives after it. The plan's way
 * is the length its root travels, read at `SAMPLES` instants; its cruising
 * speed is the median of the speeds between them. A point that does not move
 * leaves the plan as it is. The plan's clock slows with the speed, so a slower
 * walker steps as long and less often, and one whose point pauses holds its
 * stride where it is.
 * @param plan The walker's stepping plan at its own pace, laid along the
 * point's way.
 * @param where Where the point is at a film second.
 * @param start The film second the walker's plan begins.
 * @param rests The film second the point comes to rest.
 * @returns The plan at the point's speed or the independent untimed route.
 */
export function prepareWalkStation(
  context: IAutoMovieMotionHumanActionContext,
  plan: IWalkStationPlan,
  where: (t: number) => IAutoMovieVector3,
  start: number,
  rests: number,
): IAutoMovieResult<IWalkStationPlan, IAutoMovieMotionError> {
  // The point's speed between readings.
  const count: number = Math.ceil((rests - start) / WALK_STATION_STEP);
  if (count < 1) return { success: true, value: plan };
  const step: number = (rests - start) / count;
  const speeds: number[] = [];
  let before: IAutoMovieVector3 = where(start);
  let led: number = 0;
  for (let i: number = 1; i <= count; ++i) {
    const now: IAutoMovieVector3 = where(start + i * step);
    const length: number = Math.hypot(now.x - before.x, now.z - before.z);
    speeds.push(length / step);
    led += length;
    before = now;
  }
  if (led < 1e-6) return { success: true, value: plan };

  // The plan's way: the length its root has travelled at each sampled second.
  let horizontal: WalkStationHorizontalRoot | undefined = plan.horizontalRoot;
  if (horizontal === undefined) {
    const root: IAutoMovieMotionHumanActionPlan.Read =
      plan.preparePosture?.(["root"]) ?? plan.posture;
    horizontal = (t: number): WalkStationHorizontalPoint => root(t).root;
  }
  const way: readonly IStretch[] = prepareWay(plan.end, horizontal);
  const whole: number = way[way.length - 1]!.to;
  if (whole < 1e-9) return { success: true, value: plan };
  const cruise: number = way
    .map(({ rate }: IStretch): number => rate)
    .sort((a: number, b: number): number => a - b)[way.length >> 1]!;

  // Where the plan's own stop begins: the end of its last stretch at cruising speed.
  let brake: number = whole;
  for (let i: number = way.length; i >= 1; --i)
    if (way[i - 1]!.rate >= WALK_STATION_CRUISE * cruise) {
      brake = way[i - 1]!.to;
      break;
    }
  const secondAt: (length: number) => number = prepareSecondAt(way);

  // The walker's speed follows the point's while it moves and the plan's own stop has not begun.
  const tick: number = WALK_STATION_TICK;
  const decay: number = Math.exp(-WALK_STATION_GAIN * tick);
  const clock: number[] = [0];
  let travelled: number = 0;
  let speed: number = 0;
  for (
    let t: number = 0;
    t < rests - start && travelled < brake && clock.length < WALK_STATION_TICKS;
    t += tick
  ) {
    const asked: number = Math.min(
      WALK_STATION_FASTEST * cruise,
      speeds[Math.min(count - 1, Math.floor(t / step))]!,
    );
    travelled +=
      asked * tick + ((speed - asked) * (1 - decay)) / WALK_STATION_GAIN;
    speed = asked + (speed - asked) * decay;
    clock.push(secondAt(Math.min(travelled, whole)));
  }

  // The rest of the way on the plan's own clock, its rate coming to 1 from the rate the speed has here.
  let planned: number = clock[clock.length - 1]!;
  const own: number =
    way[
      Math.min(
        WALK_STATION_SAMPLES - 1,
        Math.floor((planned / plan.end) * WALK_STATION_SAMPLES),
      )
    ]!.rate;
  let pace: number =
    own > 1e-6 ? Math.min(WALK_STATION_FASTEST, speed / own) : 1;
  while (planned < plan.end - 1e-9 && clock.length < WALK_STATION_TICKS) {
    planned += tick + ((pace - 1) * (1 - decay)) / WALK_STATION_GAIN;
    pace = 1 + (pace - 1) * decay;
    clock.push(Math.min(plan.end, planned));
  }

  // A clock that ran out of entries before the plan's end would jump to it.
  if (planned < plan.end - 1e-9)
    return { ...humanValidationFailure(context, [{
      kind: "parameter",
      axis: "station.until",
      value: rests,
      feasible: null,
      reason: `the station keeps the walker for longer than ${(WALK_STATION_TICKS * tick).toFixed(0)} s, the longest a walk is timed for`,
      fix: "end the station sooner, or split the walk",
    }], rests - context.offset), value: {
      ...plan,
      events: plan.events.filter(({ name }) => name !== "arrive"),
    } };
  clock[clock.length - 1] = plan.end;
  return { success: true, value: prepareWalkPaced(plan, tick, clock) };
}
