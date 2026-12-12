import {
  AutoMovieEngineMotionOscillator,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionOscillator,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { readHumanNumericDefault as defaulted } from "../reach-placement/readHumanNumericDefault";
import { ZERO } from "../reference-frames/ZERO";
import type { IGiven } from "./IGiven";
import type { IHeld } from "./IHeld";
import { SETTLED } from "./SETTLED";
import { prepareGiven } from "./prepareGiven";
import { prepareHeldAt } from "./prepareHeldAt";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The hands carried along the incoming velocity after the contact and back,
 * absorbing the prop's momentum: the "give" of a catch.
 */
export function interceptGive<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanIntercept.IGive<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const frequency: IAutoMovieMotionHumanDefault.INumbered = defaulted(
    context,
    "give.frequency",
  );
  const damping: IAutoMovieMotionHumanDefault.INumbered = defaulted(
    context,
    "give.damping",
  );
  const spring: IAutoMovieMotionOscillator.ISpring = {
    frequency: frequency.value,
    damping: damping.value,
  };
  const depth: IAutoMovieMotionHumanDefault.INumbered = defaulted(
    context,
    "give.depth",
  );
  const turn: IAutoMovieMotionOscillator.IPeak =
    AutoMovieEngineMotionOscillator.peak(spring);
  const start: number = props.intercept.time;
  const end: number =
    props.end === undefined ? props.phases.end : props.phases.time(props.end);
  if (end <= start)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "until",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: start,
        maximum: props.phases.end,
        unit: "s",
        open: "minimum",
      },
      reason: `the give ends at ${end.toFixed(3)} s, not after the meeting at ${start.toFixed(3)} s`,
      fix: "end the give at an instant after the contact",
    }, context.offset + start);
  // The hands start along the object's incoming velocity at its speed, or
  // slower where that speed would carry them past the give's depth: the
  // excursion is linear in the initial rate (`peak`).
  const speed: number = AutoMovieEngineVector3.length(props.intercept.velocity);
  const rate: IAutoMovieVector3 =
    speed === 0
      ? ZERO
      : AutoMovieEngineVector3.scale(
          props.intercept.velocity,
          Math.min(speed, depth.value / turn.reach) / speed,
        );
  const settled: number = AutoMovieEngineMotionOscillator.settling({
    ...spring,
    share: SETTLED,
  });
  // The response keyed at the meeting, at its turn (a stop: its rate is
  // zero there) and where it has settled, those inside the window.
  const times: number[] = [
    start,
    start + turn.time,
    start + settled,
  ].filter(
    (time: number, i: number, all: number[]): boolean =>
      time <= end && (i === 0 || time > all[i - 1]!),
  );
  // The give holds its full weight and lets go over the response's settling
  // time, or over the whole window when that is shorter, so the weight's
  // fall meets a hand already back at rest within `SETTLED` of its peak.
  const release: number = end - Math.min(end - start, settled);
  const weight: AutoMovieEngineMotionKeyCurve.IKey[] = [
    { time: start, value: 1 },
    ...(release > start ? [{ time: release, value: 1 }] : []),
    { time: end, value: 0 },
  ].map(
    (key: { time: number; value: number }): AutoMovieEngineMotionKeyCurve.IKey => ({
      type: "stop",
      ...key,
    }),
  );
  const advance: ReturnType<
    typeof AutoMovieEngineMotionOscillator.prepareAdvance
  > = AutoMovieEngineMotionOscillator.prepareAdvance({
    ...spring,
    state: { value: ZERO, rate },
  });
  // The displacement is the oscillator's closed form at each second.
  function shiftAt(time: number): IAutoMovieVector3 {
    return advance(time - start).value;
  }
  const held: IHeld[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const [index, side] of props.sides.entries()) {
    const found: ReturnType<ReturnType<typeof prepareHeldAt>> = prepareHeldAt(context, side, index)(start);
    warnings.push(...(found.warnings ?? []));
    if (!found.success)
      return { ...found, ...(warnings.length === 0 ? {} : { warnings }) };
    held.push(found.value);
  }
  const tracks: IAutoMovieMotionHumanPreparedLimb[] = [];
  const inputs: IAutoMovieMotionHumanPreparedInput[] = [];
  // The meeting's own reads travel with the give that follows it.
  const reads: Pick<IAutoMovieMotionHumanPreparedPart, "defaults" | "variations"> = {
    defaults: [...props.intercept.defaults, frequency.use, damping.use, depth.use],
    variations: props.intercept.variations,
  };
  for (const hand of held) {
    const measured: ReturnType<typeof prepareGiven> = prepareGiven(context, hand, shiftAt, times, end);
    warnings.push(...(measured.warnings ?? []));
    if (!measured.success) return {
      ...measured,
      value: tracks.length === 0 ? null : prepareHumanPart({ ...reads, tracks, inputs }),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
    const given: IGiven = measured.value;
    const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      start,
      end,
      weight,
      body: context.body,
      limb: hand.beneath.limb,
      ...(hand.beneath.input === undefined ? {} : { input: hand.beneath.input.name }),
      keys: given.keys,
      positionResult: given.position,
      command: "AutoMovieMotionHumanIntercept.give",
      ...(context.work === undefined ? {} : { work: context.work }),
    });
    warnings.push(...(fitted.warnings ?? []));
    if (!fitted.success) return {
      ...fitted,
      value: tracks.length === 0 ? null : prepareHumanPart({ ...reads, tracks, inputs }),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
    tracks.push(fitted.value);
    if (hand.beneath.input !== undefined) inputs.push(hand.beneath.input);
  }
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    ...reads,
    tracks,
    inputs,
    events: [{ name: "secured", time: Math.min(props.phases.end, start + turn.time) }],
  });
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
