import {
  AutoMovieEngineKeyframeSearch,
  type AutoMovieEngineMotionFlight,
} from "@automovie/engine";

import { climbPower } from "./climbPower";
import { legPower } from "./legPower";
import { PROPELLER_SPEEDS } from "./PROPELLER_SPEEDS";
import { THROTTLE_SECONDS } from "./THROTTLE_SECONDS";

/**
 * Prepare the degrees a propeller has turned at each film second of a flight.
 *
 * The engine opens at idle when the flight starts at rest, else at the power
 * its start's path angle implies. At each leg's start the throttle moves from
 * the speed reached toward the leg's over `THROTTLE_SECONDS` (`T`), eased by
 * `S(u) = 3u² − 2u³`, so the speed never steps; a leg shorter than the move
 * hands the next leg the speed it reached. A revolution per minute turns 6
 * degrees per second, so `Δ` seconds of a move from `a` toward `b` turn
 * `6 (a min(Δ, T) + (b − a) T (u³ − u⁴ / 2) + b max(0, Δ − T))` degrees, with
 * `u = min(Δ / T, 1)`. Outside the flight the turn holds its ends.
 *
 * @param course The flight's start and legs.
 * @param plan The prepared flight, one span per leg.
 * @returns The degrees turned since the flight's start at a film second.
 */
export function preparePropellerTurn(
  course: AutoMovieEngineMotionFlight.IProps,
  plan: AutoMovieEngineMotionFlight.IPlan,
): (t: number) => number {
  if (plan.legs.length === 0) return (): number => 0;
  const turn = (from: number, to: number, seconds: number): number => {
    const u: number = Math.min(seconds / THROTTLE_SECONDS, 1);
    return (
      6 *
      (from * Math.min(seconds, THROTTLE_SECONDS) +
        (to - from) * THROTTLE_SECONDS * (u ** 3 - u ** 4 / 2) +
        to * Math.max(0, seconds - THROTTLE_SECONDS))
    );
  };
  const starts: number[] = [];
  const froms: number[] = [];
  const tos: number[] = [];
  const turned: number[] = [];
  let speed: number =
    course.start.speed === 0
      ? PROPELLER_SPEEDS.idle
      : climbPower(course.start.climb);
  let total: number = 0;
  for (const [k, span] of plan.legs.entries()) {
    const to: number = legPower(course.legs[k]!, speed);
    const seconds: number = span.end - span.start;
    const u: number = Math.min(seconds / THROTTLE_SECONDS, 1);
    starts.push(span.start);
    froms.push(speed);
    tos.push(to);
    turned.push(total);
    total += turn(speed, to, seconds);
    speed += (to - speed) * u * u * (3 - 2 * u);
  }
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      starts.length,
      (index: number): number => starts[index]!,
    );
  return (t: number): number => {
    const time: number = Math.min(Math.max(t, plan.start), plan.end);
    const k: number = Math.max(0, after(time) - 1);
    return turned[k]! + turn(froms[k]!, tos[k]!, time - starts[k]!);
  };
}
