import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanWalkFacingToward,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { floor as humanSupportFrameFloor } from "../carrier-support/human-support-frame/floor";
import { planHumanGait } from "../gait-admission/planHumanGait";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { WalkStationHorizontalRoot } from "../locomotion/WalkStationHorizontalRoot";
import { UP } from "../reference-frames/UP";
import type { IWalkStationPlan } from "../walk-tempo/IWalkStationPlan";
import type { WalkStationHorizontalPoint } from "../walk-tempo/WalkStationHorizontalPoint";
import { prepareWalkPaced } from "../walk-tempo/prepareWalkPaced";
import { HUMAN_TRAVEL_LEAF_WALK_GAP } from "./HUMAN_TRAVEL_LEAF_WALK_GAP";
import { HUMAN_TRAVEL_LEAF_WALK_PLAN_HIPS as HIPS } from "./HUMAN_TRAVEL_LEAF_WALK_PLAN_HIPS";
import { HUMAN_TRAVEL_LEAF_WALK_SPACING } from "./HUMAN_TRAVEL_LEAF_WALK_SPACING";
import { HUMAN_TRAVEL_LEAF_WALK_TICK } from "./HUMAN_TRAVEL_LEAF_WALK_TICK";
import { HUMAN_TRAVEL_LEAF_WALK_TURN } from "./HUMAN_TRAVEL_LEAF_WALK_TURN";
import type { IHumanTravelLeafWalkPaced } from "./IHumanTravelLeafWalkPaced";
import type { IHumanTravelLeafWalkProps } from "./IHumanTravelLeafWalkProps";
import type { IHumanTravelLeafWalkReading } from "./IHumanTravelLeafWalkReading";
import type { IHumanTravelLeafWalkStance } from "./IHumanTravelLeafWalkStance";
import type { IHumanTravelLeafWalkSwing } from "./IHumanTravelLeafWalkSwing";
import { humanTravelLeafHoldsLost } from "./humanTravelLeafHoldsLost";
import { humanTravelLeafWalkGaitFor } from "./humanTravelLeafWalkGaitFor";
import { humanTravelLeafWalkPlanCentre as centre } from "./humanTravelLeafWalkPlanCentre";
import { humanTravelLeafWalkPlanOver as over } from "./humanTravelLeafWalkPlanOver";
import { humanTravelLeafWalkPlanTurned as turned } from "./humanTravelLeafWalkPlanTurned";
import { humanTravelLeafWalkPlanTwist as twist } from "./humanTravelLeafWalkPlanTwist";
import { humanTravelLeafWalkSwingsOf } from "./humanTravelLeafWalkSwingsOf";

/**
 * The walk that keeps the take's stance in the leaf's frame, on the act's
 * clock; none when the leaf does not turn after the take, or when the arm
 * holds the handle from the standing base throughout its swing
 * (`humanTravelLeafHolds`).
 * @param context The door law's context; its entry is where the walk
 * starts.
 * @param props The act's length, the take and the handle.
 * @returns The base plan over the act, or null when the body may stand.
 * Refuses with `reach` on `handle` when the leaf swings faster than the
 * walk's fastest cadence follows, naming the largest swing followed; and as
 * the walk refuses its way (an obstacle in it).
 */
export function humanTravelLeafWalkPlan(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanTravelLeafWalkProps,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan | null, IAutoMovieMotionError> {
  const take: number = Math.min(props.take, props.duration);
  const site: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.handle });
  const opening: ReturnType<typeof site> = site(take);
  if (!opening.success) return opening;
  const taken: IAutoMovieRigidTransform = opening.value;
  const observations: IAutoMovieMotionError[] = [...(opening.warnings ?? [])];
  const unturned: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    taken.rotation,
  );
  const yaw: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(UP);
  const floor: number = humanSupportFrameFloor(context.body, context.entry);
  const entry: IAutoMovieMotionHumanActionContext["entry"] = context.entry;
  // The stance's datum is the pelvis's floor point as the entry displays
  // it, the point the walk arrives with on its `to`; the feet close round
  // it as the walk's own closing steps place them.
  const pelvis: IAutoMovieVector3 = preparePoseBones(context.body, HIPS)(
    entry.pose,
  )[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const start: IAutoMovieVector3 = { x: pelvis.x, y: floor, z: pelvis.z };
  // The stance's offset from the handle at the take, in the world.
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    start,
    taken.position,
  );

  // The stance the take relation asks at a second: the leaf's turn about
  // the vertical since the take, and the pelvis's floor point carried with it.
  function asked(now: IAutoMovieRigidTransform): IHumanTravelLeafWalkStance {
    const turn: number = twist(
      AutoMovieEngineQuaternion.multiply(now.rotation, unturned),
    );
    const at: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      now.position,
      AutoMovieEngineQuaternion.rotateVector(yaw(turn), offset),
    );
    return { at: { x: at.x, y: floor, z: at.z }, turn };
  }

  // Where the swing ends: the last reading at which the stance moves. Each
  // reading holds the stance's way, metres from its start, to that tick.
  const readings: IHumanTravelLeafWalkReading[] = [];
  const times: readonly number[] =
    AutoMovieEngineMotionSampling.prepareWindowSampleTimes(
      0,
      props.duration,
      1 / HUMAN_TRAVEL_LEAF_WALK_TICK,
    );
  for (const [i, time] of times.entries()) {
    const sampled: ReturnType<typeof site> | undefined = time <= take ? undefined : site(time);
    if (sampled?.success === false) return withContactWarnings(sampled, { warnings: observations });
    observations.push(...(sampled?.warnings ?? []));
    const stance: IHumanTravelLeafWalkStance = asked(sampled?.value ?? taken);
    readings.push({
      ...stance,
      time,
      length:
        i === 0
          ? 0
          : readings[i - 1]!.length +
            AutoMovieEngineVector3.horizontalDistance(stance.at, readings[i - 1]!.at),
    });
  }
  let rests: number = 0;
  for (let i: number = 1; i < readings.length; ++i)
    if (AutoMovieEngineVector3.horizontalDistance(readings[i]!.at, readings[i - 1]!.at) > 1e-4) rests = i;
  const last: IHumanTravelLeafWalkReading = readings[rests]!;
  if (last.time <= take || Math.abs(last.turn) < HUMAN_TRAVEL_LEAF_WALK_TURN)
    return withContactWarnings({ success: true, value: null }, { warnings: observations });
  // Standing while the arm holds the handle from there throughout.
  const lost: ReturnType<typeof humanTravelLeafHoldsLost> = humanTravelLeafHoldsLost(context, {
    side: props.side,
    handle: props.handle,
    take,
    rests: last.time,
    tick: HUMAN_TRAVEL_LEAF_WALK_TICK,
    standing: props.standing,
  });
  if (!lost.success) return withContactWarnings(lost, { warnings: observations });
  if (lost.value === undefined) return withContactWarnings({ ...lost, value: null }, { warnings: observations });

  // The way, its points a spacing apart along the handle's path.
  const way: IAutoMovieVector3[] = [];
  const every: number = Math.max(
    1,
    Math.round(HUMAN_TRAVEL_LEAF_WALK_SPACING / HUMAN_TRAVEL_LEAF_WALK_TICK),
  );
  for (let i: number = every; i < rests; i += every) {
    const point: IAutoMovieVector3 = readings[i]!.at;
    if (AutoMovieEngineVector3.horizontalDistance(point, way.at(-1) ?? start) > HUMAN_TRAVEL_LEAF_WALK_GAP) way.push(point);
  }

  // The hinge: the centre the stance turns about, from the first stance
  // and the last, and the angle the body faced it at.
  const hinge: IAutoMovieVector3 = centre(start, last.at, last.turn);
  const facing: IAutoMovieMotionHumanWalkFacingToward = {
    type: "toward",
    toward: hinge,
    turn: turned(
      AutoMovieEngineVector3.heading(
        AutoMovieEngineVector3.subtract(hinge, start),
      ),
      entry.posture.yaw,
    ),
  };
  // The gait for the speed the leaf carries the stance at: it keeps up with
  // the leaf at its fastest, read over the way points' spacing; where the
  // leaf is slower the walk waits for it.
  let fastestStance: number = 0;
  for (let i: number = 0; i < rests; ++i) {
    const to: number = Math.min(rests, i + every);
    fastestStance = Math.max(
      fastestStance,
      (readings[to]!.length - readings[i]!.length) /
        (readings[to]!.time - readings[i]!.time),
    );
  }
  const paced: IHumanTravelLeafWalkPaced = humanTravelLeafWalkGaitFor(
    context.body,
    fastestStance,
  );
  const hurry: number = paced.hurry;
  // The walk keeps the level its entry stands on (`walkLevelSupport`), a
  // raised sill included.
  const planned: ReturnType<typeof planHumanGait> = planHumanGait(
    {
      ...context,
      params: {
        to: last.at,
        ...(way.length === 0 ? {} : { via: way }),
        facing,
        armSwing: 0,
      },
    },
    { gait: paced.gait },
  );
  const warnings: readonly IAutoMovieMotionError[] = [...observations, ...(lost.warnings ?? []), ...(planned.warnings ?? [])];
  const notices: Pick<ReturnType<typeof humanTravelLeafWalkPlan>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!planned.success) return { ...planned, ...notices };
  const walked: IWalkStationPlan = planned.value;
  let root: WalkStationHorizontalRoot | undefined = walked.horizontalRoot;
  if (root === undefined) {
    const rootPosture: IAutoMovieMotionHumanActionPlan.Read =
      walked.preparePosture?.(["root"]) ?? walked.posture;
    root = (t: number): WalkStationHorizontalPoint => rootPosture(t).root;
  }
  const went: number[] = [0];
  let before: WalkStationHorizontalPoint = root(0);
  const walkTimes: readonly number[] =
    AutoMovieEngineMotionSampling.prepareWindowSampleTimes(
      0,
      walked.end,
      1 / HUMAN_TRAVEL_LEAF_WALK_TICK,
    );
  for (let i: number = 1; i < walkTimes.length; ++i) {
    const now: WalkStationHorizontalPoint = root(walkTimes[i]!);
    went.push(went[i - 1]! + Math.hypot(now.x - before.x, now.z - before.z));
    before = now;
  }
  const total: number = went.at(-1)!;
  const span: number = Math.max(1e-9, readings[rests]!.length);
  // The first walked tick whose way is not short of a length, less one: the
  // tick the length lies after, the last when the walk falls short of it.
  const walkedTo: (length: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      went.length - 1,
      (i: number): number => went[i + 1]!,
    );
  function reached(length: number): number {
    const low: number = walkedTo(length);
    const step: number =
      (low + 1 < went.length ? went[low + 1]! : went[low]!) - went[low]!;
    const start: number = walkTimes[low]!;
    return step > 1e-12
      ? Math.min(
          walked.end,
          start + ((length - went[low]!) / step) * (walkTimes[low + 1]! - start),
        )
      : start;
  }
  // A leaf that asks the stance to go faster than the walk's fastest
  // cadence carries it leaves the walk behind, and the stance the hand
  // holds the handle from is lost. The walk's own speed is its cruising
  // speed; its start and its stop are slower by its own plan, not by the
  // person's limit.
  // The walk's cruising speed is its fastest over one stride, the pelvis's
  // own sway averaged out: a short slow walk spends most of its time
  // gathering and shedding speed and turning, so a median of its speeds
  // read those, not its cruise.
  const strideTicks: number = Math.max(
    1,
    Math.round((2 * paced.period) / HUMAN_TRAVEL_LEAF_WALK_TICK),
  );
  let cruise: number = 0;
  for (let i: number = 0; i + strideTicks < went.length; ++i)
    cruise = Math.max(
      cruise,
      (went[i + strideTicks]! - went[i]!) /
        (walkTimes[i + strideTicks]! - walkTimes[i]!),
    );
  if (strideTicks >= went.length) cruise = total / walked.end;
  const fastest: number = hurry * cruise;
  for (let i: number = 1; i <= rests; ++i) {
    const asked: number =
      ((readings[i]!.length - readings[i - 1]!.length) /
        (readings[i]!.time - readings[i - 1]!.time)) *
      (total / span);
    if (asked > fastest) {
      const followed: number = Math.abs(readings[i - 1]!.turn);
      const lost: number = Math.abs(readings[i]!.turn);
      const refused: ReturnType<typeof humanValidationFailure> = humanValidationFailure(context, [{
        kind: "reach",
        axis: "handle",
        value: lost,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: followed,
          unit: "degrees",
        },
        reason: `the hand loses the handle at ${readings[i]!.time.toFixed(3)} s, the door swung ${lost.toFixed(1)} degrees, faster than the person can walk round with it at the walk's fastest cadence; the largest swing followed is ${followed.toFixed(1)} degrees`,
        fix: `open the door at most ${followed.toFixed(1)} degrees, or swing it more slowly`,
      }], readings[i]!.time, readings[i]!.at);
      return { ...refused, ...notices };
    }
  }
  // Where the stance asks the body to be, walk seconds at each tick: the
  // share of its way the stance has gone, never stepping faster than the
  // fastest cadence, so where the walk's own start or stop is slower it
  // trails the stance a little and closes on it; once the leaf rests, the
  // walk's own pace.
  const ideal: number[] = [];
  for (let i: number = 0; i <= rests; ++i)
    ideal.push(
      Math.min(
        reached((readings[i]!.length / span) * total),
        i === 0
          ? 0
          : ideal[i - 1]! + hurry * (readings[i]!.time - readings[i - 1]!.time),
      ),
    );
  const nextReading: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      rests + 1,
      (i) => times[i]!,
    );
  function wanted(t: number): number {
    if (t >= last.time)
      return Math.min(walked.end, ideal[rests]! + (t - last.time));
    const i: number = nextReading(t) - 1;
    const u: number = (t - times[i]!) / (times[i + 1]! - times[i]!);
    return ideal[i]! + (ideal[i + 1]! - ideal[i]!) * u;
  }
  // The clock: the body follows the stance in double support, and takes
  // each swing once the stance reaches it at the swing's own pace or faster,
  // never slower, waiting after it for the stance; a slow walk's swing is
  // already drawn out as far as a person's is (`gaitFor`), its steps short
  // enough that the stance soon catches up.
  const swings: readonly IHumanTravelLeafWalkSwing[] = humanTravelLeafWalkSwingsOf(
    walked,
  );
  const clock: number[] = [0];
  const limit: number =
    rests + 2 * Math.ceil(walked.end / HUMAN_TRAVEL_LEAF_WALK_TICK) + rests + 1;
  // The first swing that has not landed by a second: the swings are joined,
  // so their landings rise, and the clock never runs back.
  const upcoming: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      swings.length,
      (k: number): number => swings[k]!.on,
    );
  for (let i: number = 1; clock[i - 1]! < walked.end; ++i) {
    const was: number = clock[i - 1]!;
    if (i > limit) {
      clock.push(walked.end);
      break;
    }
    const k: number = upcoming(was);
    const inside: boolean = k < swings.length && was >= swings[k]!.off;
    clock.push(
      Math.min(
        walked.end,
        Math.max(
          inside ? was + HUMAN_TRAVEL_LEAF_WALK_TICK : was,
          Math.min(
            wanted(i * HUMAN_TRAVEL_LEAF_WALK_TICK),
            was + (inside ? paced.swingHurry : paced.supportHurry) * HUMAN_TRAVEL_LEAF_WALK_TICK,
          ),
        ),
      ),
    );
  }
  const value: IAutoMovieMotionHumanActionPlan = over(
    prepareWalkPaced(walked, HUMAN_TRAVEL_LEAF_WALK_TICK, clock),
    props.duration,
  );
  return { ...planned, value, ...notices };
}
