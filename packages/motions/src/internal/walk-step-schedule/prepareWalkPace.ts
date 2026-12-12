import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieMotionHumanWalkPace } from "@automovie/interface";

import type { IWalkPace } from "./IWalkPace";
import type { IWalkPaceProps } from "./IWalkPaceProps";
import { WALK_PACE_DOUBLINGS } from "./WALK_PACE_DOUBLINGS";
import { WALK_PACE_FIRST } from "./WALK_PACE_FIRST";
import { WALK_PACE_FLOOR } from "./WALK_PACE_FLOOR";
import { WALK_PACE_SETTLED } from "./WALK_PACE_SETTLED";
import { WALK_PACE_SHORTEST_RAMP } from "./WALK_PACE_SHORTEST_RAMP";
import { walkPaceIntegral } from "./walkPaceIntegral";

/**
 * Maps step timing in seconds to pelvis travel in metres.
 *
 * With a cruising walking step between departure and arrival, the first
 * accelerating steps absorb the part of the distance left by the whole cruising
 * steps. The cruise can retain both its step and its cadence.
 *
 * The pelvis gathers its speed over a ramp, from rest or from the speed the
 * gait is entered at (`IProps.entrySpeed`), cruises one step per period and
 * sheds the speed over a second ramp, each ramp a smooth step of the speed
 * (zero rate and zero rate of rate at both ends). At a heel strike the landing
 * footprint lies `front` steps ahead of the pelvis. A gait with a flight passes
 * at a foot's mid-stance over the middle of the way its centre of pressure
 * travels, from the heel to the ball: the spring-mass leg of running is
 * symmetric about its contact (Blickhan 1989, J Biomech 22:1217), so the leg
 * lands as far ahead of that contact as it leaves it behind. That puts the
 * landing `1 - swing / 2T` steps ahead less the `lead` the middle lies ahead of
 * the ankle; a gait with double support shares the step between the two legs,
 * so the footprint lies no more than half a step ahead. Cruising, the pelvis is
 * `j - front` steps along at heel strike j when the ramp up lasts twice the
 * time from the start to `1 - front` periods before the first heel strike, and
 * it ends over the closing pair when the ramp down lasts `2 (1 - front)`
 * periods.
 *
 * The ramp up lasts longer wherever that would carry the pelvis past the foot
 * left standing at the start, by the time it lifts one period after the first
 * toe-off, further than a cruising stance carries it past its footprint: a leg
 * trails no further at the start than in full stride. The period then lengthens
 * so the longer ramp does not quicken the cruise, and a plan too short for both
 * ramps shrinks them in proportion.
 *
 * A called walk keeps its asked period through the opening and adds steps if
 * it needs them to reach the destination. A cadenced station also supplies
 * the pelvis path itself (`IProps.travel`), so each step is as long as the
 * path goes in that time.
 *
 * The cruise holds the asked speed. A gait whose cadence is neither called nor
 * set by its path plans its period from its cruising step: the longest step
 * where its cruise holds the asked speed, else the step at which the cruise
 * crosses it, one bracketed root, so a way the whole steps divide into
 * shorter ones is crossed at a quicker cadence, not a slower speed.
 *
 * Parameter props: The distance in metres, the number of steps, the longest
 * step in metres, the asked speed in m/s, the swing in step periods, and the
 * realised period for a planned one.
 * Returns: The timing.
 */
export function prepareWalkPace(
  props: IAutoMovieMotionHumanWalkPace.IProps & IWalkPaceProps,
): IWalkPace {
  const pace: IWalkPace = paceAt(props, props.longest);
  if (
    props.travel !== undefined ||
    props.called === true ||
    props.distance <= WALK_PACE_FLOOR
  )
    return pace;
  // The cruise falls as the planned step grows: the period grows with the
  // step, and with it the way's last instant and both ramps, over which the
  // fixed distance is spread (`speed = D / (last - (up + down) / 2)`). The
  // step whose cruise holds the asked speed is therefore one bracketed root:
  // the bracket grows from the longest step by doublings or halvings to the
  // first crossing, and the shared crossing search closes it.
  function excess(at: IWalkPace): number {
    return at.stride / at.period - props.speed;
  }
  const first: number = excess(pace);
  if (Math.abs(first) <= WALK_PACE_SETTLED * props.speed) return pace;
  const grows: boolean = first > 0;
  let near: number = props.longest;
  let nearExcess: number = first;
  let far: number = props.longest;
  let farExcess: number = first;
  for (let i: number = 0; i < WALK_PACE_DOUBLINGS && farExcess > 0 === grows; i++) {
    near = far;
    nearExcess = farExcess;
    far = grows ? far * 2 : far / 2;
    farExcess = excess(paceAt(props, far));
  }
  if (farExcess > 0 === grows) return paceAt(props, far);
  const [low, high]: readonly [number, number] = grows ? [near, far] : [far, near];
  const crossing: AutoMovieEngineMath.IBracketedCrossingResult =
    AutoMovieEngineMath.bracketedCrossing({
      f: (step: number): number => excess(paceAt(props, step)),
      past: (residual: number): boolean => residual <= 0,
      low,
      high,
      known: grows
        ? { low: nearExcess, high: farExcess }
        : { low: farExcess, high: nearExcess },
      tolerance: WALK_PACE_SETTLED * props.longest,
    });
  return paceAt(props, crossing.high);
}

/*
 * The timing whose cruise is planned at `step` metres a period.
 */
function paceAt(
  props: IAutoMovieMotionHumanWalkPace.IProps & IWalkPaceProps,
  step: number,
): IWalkPace {
  // The first toe-off at a period: a standing start's initiation, or a
  // gait in stride's next footfall one period after the standing foot's
  // stance began, `stride` seconds before the start.
  function opening(period: number): number {
    return props.firstPlant !== undefined
      ? props.firstPlant - period * props.ratio
      : props.stride === undefined
        ? WALK_PACE_FIRST
        : period * (1 - props.ratio) - props.stride;
  }
  const n: number = props.steps;
  const floor: number = WALK_PACE_FLOOR;
  const base: number = props.period(Math.max(step, floor) / props.speed);
  const front: number =
    props.ratio > 1
      ? Math.max(
          floor,
          1 - props.ratio / 2 - (props.lead ?? 0) / Math.max(props.distance / n, floor),
        )
      : Math.min(0.5, 1 - props.ratio / 2);

  // The time a cruising stance carries the pelvis past its footprint, in
  // periods: from `front` periods after the heel strike to the toe-off.
  const trail: number = Math.max(floor, 2 - props.ratio - front);

  // The ramp up at a period: its formula, and its length, longer where the
  // formula's ramp would carry the pelvis past the standing foot.
  function rampAt(T: number): { formula: number; accel: number } {
    const first: number = opening(T);
    const formula: number = Math.max(
      WALK_PACE_SHORTEST_RAMP,
      2 * (first + props.ratio * T - (1 - front) * T),
    );

    // The pelvis's way by the second toe-off, in seconds of cruising.
    const lifts: number = first + T;
    const limit: number = trail * T;
    function over(a: number): number {
      return a * walkPaceIntegral(Math.min(1, lifts / a)) + Math.max(0, lifts - a) - limit;
    }
    const beyond: number = over(formula);
    if (beyond <= 0) return { formula, accel: formula };
    // A ramp that ends by toe-off has covered half its own length plus the
    // remaining cruise: lifts - accel / 2.
    if (formula <= lifts && limit >= lifts / 2)
      return { formula, accel: Math.max(formula, 2 * (lifts - limit)) };
    // The longer ramp is still accelerating at toe-off. Keep the
    // non-overshooting side of the bracket within the period resolution.
    let high: number = formula * 2;
    let upper: number = over(high);
    for (let i: number = 0; i < WALK_PACE_DOUBLINGS && upper > 0; i++) {
      high *= 2;
      upper = over(high);
    }
    return {
      formula,
      accel:
        upper > 0
          ? high
          : AutoMovieEngineMath.bracketedCrossing({
              f: over,
              past: (residual: number): boolean => residual <= 0,
              low: formula,
              high,
              known: { low: beyond, high: upper },
              tolerance: WALK_PACE_SETTLED,
            }).high,
    };
  }

  // The ramp up and the period depend on each other: the period lengthens
  // by the ramp's excess over its formula, shared over the 2n half-ramps
  // of cruising, and the excess is read at that period. The period is so
  // the root of g(T) = T - base - excess(T) / (2n). g(base) <= 0, since the
  // ramp is never shorter than its formula, and g rises with T, since the
  // excess grows at about the ramp's own rate, below 2n; the bracket grows
  // from the base by doublings and the shared crossing search closes it on
  // its upper side, whose period never quickens the cruise. A fixed-cadence
  // way keeps the asked period, and a ramp no longer than its formula leaves
  // the base period.
  const fixedCadence: boolean = props.travel !== undefined || props.called === true;
  const opened: { formula: number; accel: number } = rampAt(base);
  const surplus: number = opened.accel - opened.formula;
  // Each period read keeps its ramp, so the chosen one is not read again.
  const lengths: Map<number, number> = new Map([[base, opened.accel]]);
  function lengthened(period: number): number {
    const ramp: { formula: number; accel: number } = rampAt(period);
    lengths.set(period, ramp.accel);
    return period - base - (ramp.accel - ramp.formula) / (2 * n);
  }
  let T: number = base;
  if (!fixedCadence && surplus > 0) {
    let low: number = base;
    let lowReading: number = -surplus / (2 * n);
    let reach: number = surplus / (2 * n);
    let high: number = base + reach;
    let highReading: number = lengthened(high);
    for (let i: number = 0; i < WALK_PACE_DOUBLINGS && highReading <= 0; i++) {
      low = high;
      lowReading = highReading;
      reach *= 2;
      high = base + reach;
      highReading = lengthened(high);
    }
    T =
      highReading <= 0
        ? high
        : AutoMovieEngineMath.bracketedCrossing({
            f: lengthened,
            past: (residual: number): boolean => residual > 0,
            low,
            high,
            known: { low: lowReading, high: highReading },
            tolerance: WALK_PACE_SETTLED,
          }).high;
  }
  let accel: number = lengths.get(T)!;
  const swing: number = props.ratio * T;
  const first: number = opening(T);
  const last: number = first + swing + n * T;

  const decel: number = 2 * (1 - front) * T;
  // Both speed ramps integrate to half their duration. Solve the
  // remaining departure duration from D = v (last - (accel + decel)/2)
  // with v = step/T, respecting the opening leg's existing reach bound.
  if (props.travel === undefined && props.ratio < 1 && props.distance > floor && n > 2)
    accel = Math.max(accel, 2 * (last - (props.distance * T) / props.longest) - decel);
  const ramps: number = Math.min(1, last / (accel + decel));
  const up: number = ramps * accel;
  const down: number = ramps * decel;
  const falls: number = last - down;

  // A gait entered moving ramps from its entry speed v0 instead of rest:
  // the ramp up then covers v0 accel / 2 beyond its smooth step's half,
  // so D = v (last - (accel + decel) / 2) + v0 accel / 2.
  const entry: number =
    props.travel !== undefined || props.distance <= floor
      ? 0
      : Math.max(0, props.entrySpeed ?? 0);
  const speed: number =
    (props.distance - (entry * up) / 2) / Math.max(1e-6, last - (up + down) / 2);
  const distance: number = props.distance;
  const travel: ((t: number) => number) | undefined = props.travel;
  function progress(t: number): number {
    if (travel !== undefined)
      return t >= last ? distance : distance * Math.min(1, travel(Math.max(0, t)));
    const inside: number = Math.min(last, Math.max(0, t));
    const rise: number = up * walkPaceIntegral(Math.min(1, inside / up));
    const cruise: number = Math.max(0, Math.min(inside, falls) - up);
    const fall: number =
      inside > falls
        ? down * (0.5 - walkPaceIntegral(1 - (inside - falls) / down))
        : 0;
    // The ramp up blends the entry speed into the cruise by the same smooth
    // step: v(t) = v0 + (v - v0) step(t / accel), so the entry speed adds
    // v0 (t - rise) while it lasts.
    const carried: number = entry * (Math.min(inside, up) - rise);
    return speed * (rise + cruise + fall) + carried;
  }
  return {
    steps: n,
    period: T,
    swing,
    last,
    first,
    front,
    stride: speed * T,
    progress,
  };
}
