import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../../math/AutoMovieEngineKeyframeSearch";
import { AutoMovieEngineVector3 } from "../../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionBallistic } from "../../../motion/AutoMovieEngineMotionBallistic";
import { AutoMovieEngineMotionTrajectory } from "../../../motion/AutoMovieEngineMotionTrajectory";
import type { IMagnusLeg } from "./IMagnusLeg";
import type { IMagnusLegInput } from "./IMagnusLegInput";
import type { IMagnusStep } from "./IMagnusStep";
import { firstEntry } from "./firstEntry";
import { prepareStep } from "./prepareStep";
import { readStep } from "./readStep";

/** Bake the curved part of a ball flight through its first plane entry. */
export function prepareMagnusLeg(input: IMagnusLegInput): IMagnusLeg {
  const {
    gravity,
    radius,
    span,
    planes,
    liftRate,
    turnRate,
    halflife,
    spinAt,
  }: IMagnusLegInput = input;
  // The lift integral can overflow.
  if (Math.max(span, turnRate) === Infinity)
    throw new RangeError("Use a representable lift over a finite flight span.");
  const h: number =
    AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep();
  const steps: IMagnusStep[] = [];
  let state: AutoMovieEngineMotionBallistic.IState = {
    position: input.origin,
    velocity: input.velocity,
  };
  let hit: number = Infinity;
  let plane: number = -1;
  function f(
    t: number,
    x: readonly number[],
  ): IAutoMovieIntegrateMotionTrajectory.IRate {
    const velocity: IAutoMovieVector3 = { x: x[3]!, y: x[4]!, z: x[5]! };
    const acceleration: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      gravity,
      AutoMovieEngineVector3.cross(liftRate, velocity),
      2 ** (-t / halflife),
    );
    return {
      dx: [
        velocity.x,
        velocity.y,
        velocity.z,
        acceleration.x,
        acceleration.y,
        acceleration.z,
      ],
    };
  }
  for (let start: number = 0; start < span && plane < 0;) {
    // Resolve the turning scale as well as fast spin decay. After 32 half-lives
    // its remaining angular impulse is below 2^-32 of the initial impulse.
    const phaseRate: number = turnRate * 2 ** (-start / halflife);
    const decayStep: number = start < 32 * halflife ? halflife / 8 : Infinity;
    const end: number = Math.min(
      span,
      start + Math.min(h, 0.025 / phaseRate, decayStep),
    );
    if (end <= start)
      throw new RangeError("Magnus flight step must advance time.");
    const width: number = end - start;
    const { position: p, velocity: v }: AutoMovieEngineMotionBallistic.IState =
      state;
    const x: number[] =
      AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
        f,
        x0: [p.x, p.y, p.z, v.x, v.y, v.z],
        start,
        end,
        h: width,
      }).value.at(end).x;
    const next: AutoMovieEngineMotionBallistic.IState = {
      position: { x: x[0]!, y: x[1]!, z: x[2]! },
      velocity: { x: x[3]!, y: x[4]!, z: x[5]! },
    };
    const step: IMagnusStep = prepareStep(start, width, state, next);
    steps.push(step);
    for (const [index, surface] of planes.entries()) {
      const root: number = firstEntry(step, surface, radius);
      if (root < hit) {
        hit = root;
        plane = index;
      }
    }
    state = next;
    start = end;
  }
  const firstAfter: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      steps.length,
      (i: number): number => steps[i]!.start,
    );
  return {
    hit,
    plane,
    state: (t: number): AutoMovieEngineMotionBallistic.IState => {
      const elapsed: number = Math.min(t, hit);
      const step: IMagnusStep = steps[Math.max(0, firstAfter(elapsed) - 1)]!;
      return { ...readStep(step, elapsed), angular: spinAt(elapsed) };
    },
  };
}
