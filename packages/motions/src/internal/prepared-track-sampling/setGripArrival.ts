import { AutoMovieEngineMotionFrame } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseMovingGrip } from "../grasp/refuseMovingGrip";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareReadPreparedVector } from "./prepareReadPreparedVector";
import { gripAngleArrival } from "./set-grip-arrival/gripAngleArrival";
import { gripArrivalRates } from "./set-grip-arrival/gripArrivalRates";
import { replaceGripSpans } from "./set-grip-arrival/replaceGripSpans";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Match the translating site's velocity and keep the wrist's closure attitude. */
export function setGripArrival(
  context: IAutoMovieMotionHumanActionContext,
  track: IAutoMovieMotionHumanPreparedLimb,
  closed: number,
  stop: number,
  velocity: IAutoMovieVector3,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
  const { position } = track;
  const index: number = position.times.indexOf(closed);
  const previous: number | undefined = position.times[index - 1];
  const next: number | undefined = position.times[index + 1];
  if (previous === undefined || next !== stop || track.input !== undefined)
    return refuseMovingGrip(context, closed, "the contact needs a fitted world key on each side");
  const at: (t: number) => IAutoMovieVector3 = prepareReadPreparedVector(
    position,
  );
  const before: IAutoMovieVector3 = at(previous);
  const contact: IAutoMovieVector3 = at(closed);
  const after: IAutoMovieVector3 = at(next);
  const errors: IHumanMotionAbortProps[] = [];
  for (const axis of ["x", "y", "z"] as const) {
    const incoming: number = (contact[axis] - before[axis]) / (closed - previous);
    const outgoing: number = (after[axis] - contact[axis]) / (next - closed);
    // Fritsch and Carlson (1980, Lemma 2): with the other endpoint at rest,
    // the tangent is between zero and three times the segment's slope.
    const low: number = Math.max(
      Math.min(0, 3 * incoming),
      Math.min(0, 3 * outgoing),
    );
    const high: number = Math.min(
      Math.max(0, 3 * incoming),
      Math.max(0, 3 * outgoing),
    );
    if (velocity[axis] < low || velocity[axis] > high)
      errors.push({
        kind: "reach",
        axis: `arrive.velocity.${axis}`,
        value: velocity[axis],
        feasible: { kind: "range", minimum: low, maximum: high, unit: "m/s" },
        reason: `the site velocity cannot join the fitted approach and braking key at ${closed} s without reversing direction`,
        fix: "move the approach or braking key, or change the site's speed",
      });
  }
  if (errors.length !== 0) return humanValidationFailure(context, errors, closed, contact);
  const spans: IAutoMovieMotionHumanPreparedCurve = prepareHumanCurve({
    type: "vector",
    keys: [
      { type: "stop", time: previous, value: before },
      { type: "velocity", time: closed, value: contact, velocity },
      { type: "stop", time: next, value: after },
    ],
  });
  const step: number = Math.min(
    AutoMovieEngineMotionFrame.STEP,
    (closed - previous) / 2,
    (next - closed) / 2,
  );
  const rates: ReturnType<typeof gripArrivalRates> = gripArrivalRates(
    context,
    track,
    contact,
    velocity,
    closed,
    step,
  );
  if (!rates.success) return rates;
  return {
    ...rates,
    value: {
      ...track,
      position: replaceGripSpans(position, index, spans),
      swivel: gripAngleArrival(track.swivel, index, rates.value.swivel, step),
      twist: gripAngleArrival(track.twist, index, rates.value.twist, step),
    },
  };
}
