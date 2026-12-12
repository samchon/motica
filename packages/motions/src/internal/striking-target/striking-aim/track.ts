import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanStrikingAim,
  IAutoMovieSuperposeMinimumJerk,
  IAutoMovieVector3,
} from "@automovie/interface";

import { observations } from "./observations";
import { predict } from "./predict";

/*
 * How a strike follows its target: the goal planned at the launch from where
 * the target is predicted to be at contact, and then online corrections, each a
 * minimum-jerk unit superposed on the strike's goal, as the target is seen to
 * move.
 *
 * A performer observes the target every film frame from the launch. Each
 * observation predicts the target's point at contact by extrapolating its
 * current velocity (a first-order prediction, the simplest model of
 * interception of moving targets; Brenner and Smeets 1996), and the change of
 * that prediction since the previous observation is added to the goal by a new
 * minimum-jerk unit that starts one visuomotor correction latency after the
 * observation and ends at the contact (Flash and Henis 1991: a second unit
 * superposed on the first, not an aborted and re-planned movement; latency 0.11
 * s, Prablanc and Martin 1992). Observations stop once a correction could no
 * longer run for its shortest duration before contact, so a target that starts
 * moving later than that is not followed: the strike lands on the line it
 * committed to, which is how a well-timed slip makes a punch miss, and why a
 * kick that commits at its chamber key (about one latency before impact) sweeps
 * through where the target was.
 *
 * A stationary target gives zero corrections and the planned goal unchanged; a
 * target moving at constant velocity is met exactly, because each prediction is
 * then exact.
 */

/**
 * Track a target.
 * Parameter aim: The target's point at a film second; called once at each
 * observation and a step before the launch, when the tracker is made.
 * Parameter timing: The timing.
 * Parameter offset: A fixed offset added to every prediction (the declared
 * accuracy and the seeded scatter), world metres.
 * Returns: The tracker, every observation's prediction made when it is.
 */
export function track(
  aim: (t: number) => IAutoMovieVector3,
  timing: IAutoMovieMotionHumanStrikingAim.ITiming,
  offset: IAutoMovieVector3,
  times: readonly number[] = observations(timing),
): IAutoMovieMotionHumanStrikingAim.ITracker {
  // Every observation's prediction, made once here in observation order:
  // the knots of the corrections the tracker superposes.
  let previous: IAutoMovieVector3 = aim(timing.launch - timing.step);
  const predictions: readonly IAutoMovieVector3[] = times.map(
    (t: number): IAutoMovieVector3 => {
      const current: IAutoMovieVector3 = aim(t);
      const projected: IAutoMovieVector3 = predict(
        current,
        previous,
        (timing.impact - t) / timing.step,
      );
      previous = current;
      return AutoMovieEngineVector3.add(projected, offset);
    },
  );
  const planned: IAutoMovieVector3 = predictions[0]!;
  // Each correction after the first observation: the change of the
  // prediction, starting one latency after its observation and lasting to
  // the contact; and the goal once each of them has been added, in order.
  const units: IAutoMovieSuperposeMinimumJerk.IUnit[] = times
    .slice(1)
    .map((time: number, i: number): IAutoMovieSuperposeMinimumJerk.IUnit => {
      const start: number = time + timing.delay;
      return {
        displacement: AutoMovieEngineVector3.subtract(
          predictions[i + 1]!,
          predictions[i]!,
        ),
        start,
        end: timing.impact,
      };
    });
  // The corrections that have started by a time, whose starts ascend.
  const started: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      units.length,
      (index: number): number => units[index]!.start,
    );
  return {
    planned,
    units: (t: number): IAutoMovieSuperposeMinimumJerk.IUnit[] =>
      units.slice(0, started(t)),
    goal: (t: number): IAutoMovieVector3 => predictions[started(t)]!,
  };
}
