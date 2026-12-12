import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanWalkFacing,
  IAutoMovieMotionHumanWalkSteps,
  IAutoMovieVector3,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { HumanFootRotation } from "../foot-support/HumanFootRotation";
import { STAND_TOE_OUT } from "../foot-support/STAND_TOE_OUT";
import { humanFootHeading } from "../foot-support/humanFootHeading";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { type IRunStanceStance } from "../locomotion/IRunStanceStance";
import { WALK_REACH_TWIST } from "../locomotion/WALK_REACH_TWIST";
import { WALK_ROOT_LOADING } from "../locomotion/WALK_ROOT_LOADING";
import { WALK_STEPS_WIDTH } from "../locomotion/WALK_STEPS_WIDTH";
import { preparePlanRunStance } from "../locomotion/preparePlanRunStance";
import { ZERO } from "../reference-frames/ZERO";
import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { WALK_FOOT_STANCE_HEEL_SHARE } from "../walk-foot-contacts/WALK_FOOT_STANCE_HEEL_SHARE";
import { walkFootStanceLanding } from "../walk-foot-contacts/walkFootStanceLanding";
import type { IWalkPath } from "../walk-footprints/IWalkPath";
import { type IWalkStepsFootprintsFootprints } from "../walk-footprints/IWalkStepsFootprintsFootprints";
import { WALK_HEADING_CLOSING } from "../walk-footprints/WALK_HEADING_CLOSING";
import { prepareWalkHeadingAbout } from "../walk-footprints/prepareWalkHeadingAbout";
import { prepareWalkHeadingCapped } from "../walk-footprints/prepareWalkHeadingCapped";
import { prepareWalkHeadingClosing } from "../walk-footprints/prepareWalkHeadingClosing";
import { prepareWalkHeadingOpening } from "../walk-footprints/prepareWalkHeadingOpening";
import { prepareWalkHeadingUncrossed } from "../walk-footprints/prepareWalkHeadingUncrossed";
import { prepareWalkPath } from "../walk-footprints/prepareWalkPath";
import { prepareWalkTurn } from "../walk-footprints/prepareWalkTurn";
import { walkStepsFootprints } from "../walk-footprints/walkStepsFootprints";
import type { IWalkPace } from "./IWalkPace";
import type { IWalkStepsOpening } from "./IWalkStepsOpening";
import { type IWalkStepsPelvisPelvis } from "./IWalkStepsPelvisPelvis";
import type { IWalkStepsPlanResult } from "./IWalkStepsPlanResult";
import { type IWalkStrideFlight } from "./IWalkStrideFlight";
import { WALK_PACE_FLOOR } from "./WALK_PACE_FLOOR";
import { prepareAlong } from "./plan-walk-steps/prepareAlong";
import { prepareFaced } from "./plan-walk-steps/prepareFaced";
import { preparePhase } from "./plan-walk-steps/preparePhase";
import { prepareTimedProgress } from "./plan-walk-steps/prepareTimedProgress";
import { unwrap } from "./plan-walk-steps/unwrap";
import { walkStepFootWindows } from "./walkStepFootWindows";
import { walkStepsPelvis } from "./walkStepsPelvis";
import { walkStrideAirborne } from "./walkStrideAirborne";
import { walkStrideFlight } from "./walkStrideFlight";
import { walkStridePace } from "./walkStridePace";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Plans footprints, stance timing and the pelvis path on one walk clock.
 *
 * Footprints follow the floor path from the feet's midpoint through the via points to the destination, taking at least two steps when there is a way to go.
 * Each landing leads the pelvis by the gait's front step periods; acceleration and braking place the feet closer than the evenly spaced cruise, whose step is at most longest.
 * Heel strikes are a step period apart. The default swing starts 0.8 step periods before its strike, and the first toe-off follows the gait's initiation.
 * A fixed facing directs the feet and pelvis while the footprints follow the travel path, with the side offset across that facing.
 * The stance rockers take the toe down by up to 55 degrees at toe-off.
 * The plan supplies the unconstrained pelvis path, and the reach stage makes each foot goal reachable on it.
 *
 * @param input The body, its entry state, the destination, the speed, the
 * longest step and the period law.
 * @param opening The fixed opening of a timed trajectory when refitting its
 * arrival.
 * @param filmTravel The same travel measured directly on the film clock,
 * where the fitted clock places its opening.
 * @param requested The preferred first swing leg at a standing entry.
 * @param fitStance An existing stance fit for refits of this same gait.
 */
export function planWalkSteps(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  input: IAutoMovieMotionHumanWalkSteps.IInput,
  opening?: IWalkStepsOpening,
  filmTravel?: (film: number) => number,
  requested?: AutoMovieHumanSide,
  fitStance?: ReturnType<typeof preparePlanRunStance>,
): IAutoMovieResult<IWalkStepsPlanResult, IAutoMovieMotionError, null> {
  const facing: IAutoMovieMotionHumanWalkFacing.IFacing | undefined =
    input.facing;
  const body: IAutoMovieMotionHumanBody = input.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const l: number = m.hipHeight;
  const yaw0: number = input.entry.posture.yaw;
  const raised: number = input.gait?.heels ?? 0;
  const forefoot: boolean = raised > 0 && (input.swing ?? 0.8) <= 1;
  function flatten(side: AutoMovieHumanSide): IAutoMovieMotionHumanFoot.IPlacement {
    const entered: IAutoMovieMotionHumanFoot.IPlacement = input.entry.feet[side];
    const { ankle, rotation } = entered;
    const flat: IAutoMovieMotionHumanFoot.IPlacement = {
      ankle: { ...ankle, y: m.ankleHeight },
      rotation: HumanFootRotation(humanFootHeading(rotation), 0),
    };
    if (!forefoot || !input.entry.feet[side].planted) return flat;
    // Keep the existing forefoot station when the entry is already raised.
    const ball = prepareHumanFootPoint(body, side, "mtp")();
    const from = ball(entered);
    const level = ball(flat);
    return {
      ankle: { x: ankle.x + from.x - level.x, y: m.ankleHeight, z: ankle.z + from.z - level.z },
      rotation: flat.rotation,
    };
  }
  const start: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanFoot.IPlacement
  > = {
    left: flatten("left"),
    right: flatten("right"),
  };
  const S: IAutoMovieVector3 = {
    x: (start.left.ankle.x + start.right.ankle.x) / 2,
    y: 0,
    z: (start.left.ankle.z + start.right.ankle.z) / 2,
  };
  const placement: IAutoMovieVector3 = input.entry.posture.root;
  const faces: (rest: IAutoMovieVector3) => IAutoMovieVector3 =
    prepareHumanFramePoint({ origin: ZERO, yaw: yaw0 });
  function floorOf(
    goal: IAutoMovieVector3,
    rest: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    const offset: IAutoMovieVector3 = faces(rest);
    return { x: goal.x - offset.x, y: 0, z: goal.z - offset.z };
  }
  const { limbs }: IAutoMovieMotionHumanWalkSteps.IInput["entry"]["posture"] =
    input.entry.posture;
  const leftFloor: IAutoMovieVector3 = floorOf(
    limbs.leftLeg?.point ?? start.left.ankle,
    body.rest[AutoMovieEngineBoneIndex.leftFoot]!,
  );
  const rightFloor: IAutoMovieVector3 = floorOf(
    limbs.rightLeg?.point ?? start.right.ankle,
    body.rest[AutoMovieEngineBoneIndex.rightFoot]!,
  );
  const roundoff: number =
    Math.sqrt(Number.EPSILON) *
    Math.max(body.measure.stature, Math.hypot(placement.x, placement.z));
  const inPlace: boolean =
    (input.swing ?? 0.8) <= 1 &&
    input.face !== undefined &&
    facing === undefined &&
    (input.via?.length ?? 0) === 0 &&
    ((input.to.x === placement.x && input.to.z === placement.z) ||
      // Feet whose middle already stands on the destination, to the film's
      // site bound, only turn: a path of a few millimetres has no way to
      // face. Navigation's goal checker latches the arrival within a
      // tolerance the same way and then turns in place (ros-navigation
      // navigation2, nav2_controller/plugins/simple_goal_checker.cpp).
      Math.hypot(input.to.x - S.x, input.to.z - S.z) <=
        AutoMovieEngineFilmTolerance.SITE ||
      // The scene places a standing body by its footprint datum; the
      // quiet alignment can translate the pelvis relative to that datum.
      Math.hypot(
        input.to.x - (leftFloor.x + rightFloor.x) / 2,
        input.to.z - (leftFloor.z + rightFloor.z) / 2,
      ) <= roundoff);
  const path: IWalkPath = prepareWalkPath(
    (inPlace ? [S, S] : [S, ...(input.via ?? []), input.to]).map(
      (p: IAutoMovieVector3): IAutoMovieVector3 => ({ x: p.x, y: 0, z: p.z }),
    ),
  );
  const D: number = path.length;
  // A flight gait's contact rolls from the heel to the ball, or stays on
  // the ball of a foot whose heel is held up; the middle of that way lies
  // ahead of the ankle.
  const ball: number = prepareHumanFootOffset(body, "left", "mtp")().z;
  const rolled: number =
    raised > 0
      ? ball
      : (prepareHumanFootOffset(body, "left", "heel")().z + ball) / 2;
  // A gait entered moving (a run out of a hurdle clearance) keeps the
  // pelvis's horizontal speed along the way's opening direction.
  const ahead: IAutoMovieVector3 = path.at(Math.min(D, WALK_PACE_FLOOR));
  const reach: number = Math.hypot(ahead.x - S.x, ahead.z - S.z);
  const entrySpeed: number =
    reach > 0
      ? Math.max(
          0,
          (input.entry.velocity.linear.x * (ahead.x - S.x) +
            input.entry.velocity.linear.z * (ahead.z - S.z)) /
            reach,
        )
      : 0;
  // A foot entered in the air while the other stands is entered in stride (`walkStride`).
  const airborne: AutoMovieHumanSide | undefined = walkStrideAirborne(
    input.entry,
  );
  const inherited: IWalkStrideFlight | undefined = walkStrideFlight(
    input.entry,
  );
  const timed: ReturnType<typeof walkStridePace> = walkStridePace(
    context,
    {
      ...input,
      distance: D,
      ratio: input.swing ?? 0.8,
      ...(input.gait?.called === true ? { called: true } : {}),
      lead: rolled,
      entrySpeed,
    },
    input.longest,
    input.entry,
    reach > 0
      ? { x: (ahead.x - S.x) / reach, y: 0, z: (ahead.z - S.z) / reach }
      : undefined,
    inherited,
  );
  if (!timed.success) return timed;
  const pace: IWalkPace = timed.value;
  const delta: number = D / pace.steps;
  const still: boolean = D < 1e-6;
  const headingAt: (s: number) => number = path.prepareHeading(delta / 2);
  const heading: number = still ? yaw0 : unwrap(headingAt(0), yaw0);
  const along$: (s: number) => number = still
    ? (): number => heading
    : prepareAlong(headingAt, heading);
  // The heading faced at a floor point, nearest the starting heading.
  // Callers read it only with a facing; without one it keeps that heading.
  const faced: ReturnType<typeof prepareFaced> | undefined =
    facing === undefined ? undefined : prepareFaced(context, facing, yaw0);
  if (faced?.success === false) return faced;
  const faced$: (point: IAutoMovieVector3, t: number) => number =
    faced?.value ?? ((): number => yaw0);
  const ending: number =
    facing === undefined
      ? unwrap(input.face ?? (still ? heading : headingAt(D)), along$(D))
      : input.face === undefined
        ? faced$(path.at(D), Infinity)
        : unwrap(input.face, yaw0);
  const local: (point: IAutoMovieVector3) => IAutoMovieVector3 =
    prepareHumanFrameLocal({ origin: S, yaw: heading });
  const half: number = ((input.gait?.width ?? WALK_STEPS_WIDTH) / 2) * l;
  const leftRest: number = Math.abs(
    body.rest[AutoMovieEngineBoneIndex.leftFoot]!.x,
  );
  const rightRest: number = Math.abs(
    body.rest[AutoMovieEngineBoneIndex.rightFoot]!.x,
  );
  const hipWidth: Record<AutoMovieHumanSide, number> = {
    left: Math.abs(body.rest[AutoMovieEngineBoneIndex.leftUpperLeg]!.x),
    right: Math.abs(body.rest[AutoMovieEngineBoneIndex.rightUpperLeg]!.x),
  };
  function rest(side: AutoMovieHumanSide): number {
    return side === "left" ? leftRest : rightRest;
  }
  const T: number = pace.period;
  const swing: number = pace.swing;
  const first: number = pace.first;
  // A walk setting off further from its facing than a foot turns in a
  // swing first turns about in place, and the pelvis sets off after those
  // footfalls at the same cadence (`walkHeading.opening`).
  const facings: Record<AutoMovieHumanSide, number> = {
    left: humanFootHeading(start.left.rotation) - STAND_TOE_OUT,
    right: humanFootHeading(start.right.rotation) + STAND_TOE_OUT,
  };
  // The foot behind sets off, unless its first footprint would cross the
  // standing foot (`walkHeading.uncrossed`): then the inside foot steps
  // first and the walk turns in place before it sets off.
  const behind: AutoMovieHumanSide =
    local(start.left.ankle).z < local(start.right.ankle).z - 1e-6
      ? "left"
      : "right";
  const firstSwing: AutoMovieHumanSide = requested ?? behind;
  const lead: AutoMovieHumanSide =
    inherited?.side ??
    opening?.lead ??
    airborne ??
    (inPlace
      ? (requested ?? (ending >= yaw0 ? "left" : "right"))
      : prepareWalkHeadingUncrossed(half)(
          firstSwing,
          { left: start.left.ankle, right: start.right.ankle },
          facings,
          path.at(Math.min(D, pace.progress(first + swing + pace.front * T))),
          heading,
        ));
  if (requested !== undefined && lead !== requested)
    return humanValidationFailure(context, [{
      kind: "reach",
      axis: "lead",
      value: requested,
      feasible: { kind: "alternatives", values: [lead] },
      reason: "the requested first footprint crosses the supporting foot",
      fix: "lead with the other foot or change the opening heading",
    }], 0, S);
  const turning: number =
    (inherited === undefined ? opening?.turning : 0) ??
    (facing === undefined
      ? prepareWalkHeadingOpening(WALK_REACH_TWIST)(
          heading,
          lead,
          facings,
          yaw0,
          !inPlace && lead !== behind,
        )
      : 0);
  // In a step turn the turning foot moves first, then the other replaces
  // it at the new heading (Hase and Stein 1999). Adjacent flat footprints
  // differ by at most one hip's usable twist after both feet's toe-out,
  // so a support need not spin to make the next step; a gait that turns by
  // shorter steps takes its share of that.
  const turnStep: number =
    (WALK_REACH_TWIST - STAND_TOE_OUT) * (input.gait?.turn ?? 1);
  const arrival: number =
    inPlace || facing !== undefined ? 0 : ending - along$(D);
  // A flight gait lands each footprint `front` strides ahead of its
  // pelvis (`prepareWalkPace`), so a pelvis turned by an angle off its way puts
  // the landing that far times the angle's sine across the body's midline,
  // past the footprint's own lateral offset (`half`) once the angle
  // exceeds `asin(half / (front stride))`, some 7 degrees at a run's
  // stride: the landing leg then reaches across the trailing one and the
  // thighs cross. An arrival turned over the closing footfalls turns the
  // pelvis by five sixths of it at the closing pair's long step, so a run
  // whose arrival exceeds that bound lands along its way and turns at the
  // arrival, in place, by as many step turns as the turn needs, as a
  // runner stops before squaring up.
  const stridden: number = pace.front * pace.stride;
  const flightTurn: boolean =
    input.travel === undefined &&
    swing > T &&
    (Math.abs(arrival) * 5) / 6 >
      (Math.asin(Math.min(1, half / Math.max(stridden, half))) * 180) / Math.PI;
  const closing: number = flightTurn
    ? Math.ceil(Math.abs(arrival) / turnStep)
    : prepareWalkHeadingClosing(turnStep)(arrival);

  // Each of the two travelling footfalls before the closing pair can take
  // one supported turn. A larger rotation needs steps around the standing
  // foot at arrival to keep the closing pair from crossing. A station
  // sets its own travel clock.
  const turnAtArrival: boolean =
    flightTurn ||
    closing > WALK_HEADING_CLOSING ||
    (input.travel === undefined &&
      swing < T &&
      Math.abs(arrival) > (WALK_HEADING_CLOSING - 1) * turnStep);

  // A walk facing off its entry turns by at most one step turn per footfall.
  const extra: number =
    facing !== undefined
      ? Math.max(
          0,
          Math.ceil(Math.abs(ending - yaw0) / turnStep) - pace.steps - turning,
        )
      : turnAtArrival
        ? closing
        : 0;
  const n: number = inPlace
    ? Math.max(1, Math.ceil(Math.abs(ending - yaw0) / turnStep))
    : pace.steps + turning + extra;
  const lag: number = turning * T;
  const last: number = inPlace
    ? first + swing + n * T
    : pace.last + lag + extra * T;
  const front: number = pace.front;
  // The stop is made over the final step (`walkRoot`): the take arrives
  // once the closing foot has accepted the weight, its loading response
  // (`walkRoot.LOADING`), and, in a gait on the balls of the feet, whose
  // closing stance lands heel first, its heel rocker has rolled it flat
  // (`walkFootStance.landing`), whichever is later.
  const duration: number =
    last +
    Math.max(
      WALK_ROOT_LOADING * 2 * T,
      raised > 0 && !forefoot ? WALK_FOOT_STANCE_HEEL_SHARE * walkFootStanceLanding(T) : 0,
    );
  const progress: (t: number, film?: number) => number =
    filmTravel === undefined
      ? (t: number): number => pace.progress(t - lag)
      : prepareTimedProgress(pace, D, lag, filmTravel);
  const flight: IRunStanceStance | undefined =
    swing > T
      ? (fitStance ?? preparePlanRunStance(body))({
          stride: pace.stride,
          share: swing / T,
          front,
          lead: rolled,
          heels: raised,
        })
      : undefined;

  // A footprint lies where the pelvis is `front` periods after its heel
  // strike, one cruising step from the last in full stride and closer in
  // the ramps, so a landing is never further ahead of the pelvis than in
  // full stride; the closing pair lies at the destination.
  function place(j: number): number {
    return j >= n
      ? D
      : Math.min(D, progress(first + swing + (j - 1) * T + front * T));
  }

  // The `closing` footfalls turn by equal shares, a third and two thirds
  // for an ordinary arrival; the pair faces the arrival. A walk that sets off away from its facing turns
  // about over its first footfalls, each foot as far as a swing turns it.
  const capped: ReturnType<typeof prepareWalkHeadingCapped> =
    prepareWalkHeadingCapped(yaw0);
  const keyedHeading: boolean =
    facing?.type === "yaw" && (facing.keys?.length ?? 0) > 0;
  let previousHeading: number = yaw0;
  const asked: number[] = Array.from(
    { length: n + 1 },
    (_: unknown, i: number): number => {
      const d: number = place(i + 1);
      const strike: number = first + swing + i * T;
      if (inPlace) return yaw0 + (ending - yaw0) * Math.min(1, (i + 1) / n);
      if (keyedHeading) {
        const wanted: number =
          i >= n - 1 ? ending : faced$(path.at(d), strike);
        previousHeading += Math.max(-turnStep, Math.min(turnStep, wanted - previousHeading));
        return previousHeading;
      }
      if (facing !== undefined)
        return capped(
          i >= n - 1 ? ending : faced$(path.at(d), strike),
          turnStep * (i + 1),
        );
      if (i >= n - 1) return ending;
      const along: number = along$(d);
      return i >= n - closing
        ? along + ((ending - along) * (i - n + closing + 1)) / closing
        : along;
    },
  );
  const towards: number[] =
    inPlace || facing !== undefined
      ? asked
      : prepareWalkHeadingAbout(2)(asked, lead, facings, yaw0);
  function towardAt(j: number): number {
    return towards[j - 1]!;
  }

  const { steps, knots, walked }: IWalkStepsFootprintsFootprints =
    walkStepsFootprints({
      body,
      m,
      path,
      facing,
      inPlace,
      airborne,
      doubleFlight: inherited !== undefined,
      landing: inherited?.landing,
      yaw0,
      lead,
      n,
      turning,
      extra,
      first,
      swing,
      T,
      half,
      hipWidth,
      rest,
      place,
      progress,
      along$,
      towardAt,
      entered: start,
    });
  // Once both feet are down, the pelvis can settle onto the declared facing
  // during the existing loading response. The feet keep their placed plants.
  if (inPlace && input.face !== undefined && last < duration)
    knots.push({ time: duration, yaw: ending });
  const yawAt: (t: number) => number = prepareWalkTurn(knots);
  const { events, stances }: ReturnType<typeof walkStepFootWindows> =
    walkStepFootWindows(steps, last, duration, forefoot);

  const {
    firstLeft,
    own,
    foot,
    root,
    amount,
    rockers,
  }: IWalkStepsPelvisPelvis = walkStepsPelvis({
    input,
    body,
    start,
    path,
    pace,
    flight,
    facing,
    inPlace,
    raised,
    forefoot,
    steps,
    doubleFlight: inherited !== undefined,
    extra,
    yawAt,
    T,
    swing,
    lag,
    first,
    front,
    progress,
    along$,
    faced$,
  });
  const value: IWalkStepsPlanResult = {
    end: duration,
    opening: { lead, turning, end: lag },
    events,
    stances,
    root,
    yaw: yawAt,
    // The stride's phase, a quarter at the first left heel strike, where
    // `sin(2 pi phase)` peaks: the arms are swung furthest, opposite the
    // legs, as the left leg lands ahead.
    phase: preparePhase(firstLeft, 2 * T),
    amount,
    foot,
    inPlace,
    lastLanding: {
      left: own.left.at(-1)?.heelStrike ?? -Infinity,
      right: own.right.at(-1)?.heelStrike ?? -Infinity,
    },
    rockers,
    walked,
  };
  return { ...timed, value };
}
