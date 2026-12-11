import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { defaulted } from "../grip/defaulted";
import { prepare as prepareInstrumentDigitFitsPrepare } from "../instrument-performance/prepare-instrument-digit-fits/prepare";
import type { IChordAudit } from "./IChordAudit";
import type { IDigitKey } from "./IDigitKey";
import type { IPressedKey } from "./IPressedKey";
import type { IPressStop } from "./IPressStop";
import { digitTracks } from "./digitTracks";
import { entryHand } from "./entryHand";
import { prepareWristAt } from "./prepareWristAt";
import { pressDrive } from "./pressDrive";
import { surfaceOf } from "./surfaceOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * One hand's press (`press`, `chord`): every key's digit on its key's point
 * lowered by its travel times the depth, which runs 0 at `from`, 1 at `at`,
 * held to the lift and 0 again by `to`, minimum-jerk between (Flash and Hogan
 * 1985); with `drive`, the first key's prop articulation driven on the same
 * depth. `axis` names the keys' field in a travel refusal (`keys[i].travel`;
 * `travel` for one press).
 *
 * The digits are fitted once at each stop by the digit fit
 * (`fitHumanDigits`) on the entry pose: each key's point and normal,
 * read at the stop, are carried from the hand's frame there (the arm's limb
 * track beneath, `wristAt`) into the entry hand's, since a digit's angles
 * depend only on its goal in its own hand's frame. Each digit bone holds the
 * fitted angles as a joint track keyed at the stops.
 */
export function pressing<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<
    IAutoMovieMotionHumanHand.IChord<Instant>,
    "phases" | "side" | "start" | "time" | "holdEnd" | "end"
  >,
  keys: readonly IAutoMovieMotionHumanHand.IChordKey[],
  axis: string,
  drive: string | undefined,
  command: string,
  chord?: IChordAudit,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.start);
  const down: number = props.phases.time(props.time);
  if (down <= start)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "at",
      value: String(props.time),
      reason: `the press is fully down at ${down.toFixed(3)} s, not after it starts down at ${start.toFixed(3)} s`,
      fix: "name an instant for `at` after `from`",
    }, context.offset + down);
  for (const [i, key] of keys.entries()) {
    if (key.travel <= 0)
      return refuseHumanMotion({
        kind: "parameter",
        axis: axis === "" ? "travel" : `${axis}[${i}].travel`,
        value: key.travel,
        reason: "a press moves the tip down by a positive travel",
        fix: "give the key's travel in metres, positive",
      }, context.offset + down);
  }
  const hold: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.holdEnd === undefined ? defaulted(context, "press.hold") : undefined;
  const lifts: number = Math.min(
    props.phases.end,
    props.holdEnd === undefined
      ? down + hold!.value
      : props.phases.time(props.holdEnd),
  );
  const up: number = Math.min(
    props.phases.end,
    props.end === undefined
      ? lifts + (down - start)
      : props.phases.time(props.end),
  );
  if (chord !== undefined && (lifts < down || up < lifts ||
      (up === lifts && props.end !== undefined && up < props.phases.end)))
    return refuseHumanMotion({
      kind: "parameter", axis: lifts < down ? "holdEnd" : "end",
      value: lifts < down ? lifts : up,
      reason: "the chord's lift and return must follow the downstroke in order",
      fix: "place the lift at or after time and the return after the lift",
    }, context.offset + (lifts < down ? lifts : up));
  const stops: IPressStop[] = [
    { time: start, depth: 0 },
    { time: down, depth: 1 },
    { time: lifts, depth: 1 },
    { time: up, depth: 0 },
  ].filter(
    (stop: IPressStop, i: number, all: IPressStop[]): boolean =>
      i === 0 || stop.time > all[i - 1]!.time,
  );
  const entry: IAutoMovieMotionHumanHand.IWrist = entryHand(
    context,
    props.side,
  );
  const rest: IAutoMovieRigidTransform = {
    position: entry.point,
    rotation: entry.rotation,
  };
  const placeAt: (local: IAutoMovieVector3) => IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.preparePoint(rest);
  const turnAt: (local: IAutoMovieVector3) => IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareDirection(rest);
  const wristAt: ReturnType<typeof prepareWristAt> =
    prepareWristAt(context, props.side);
  const pressed: readonly IPressedKey[] = keys.map((key: IAutoMovieMotionHumanHand.IChordKey): IPressedKey => {
    const { digit, surface } = surfaceOf(key.digit);
    return {
      goal: `${props.side}${digit}`,
      surface,
      travel: key.travel,
      frame: AutoMovieMotionHumanFrame.prepareAt(context, {
        target: key.target,
      }),
    };
  });
  const audit: ReturnType<typeof prepareInstrumentDigitFitsPrepare> | undefined = chord === undefined
    ? undefined
    : prepareInstrumentDigitFitsPrepare(context, props.side, chord.digits);
  const poses: IAutoMoviePose[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const targets: IDigitKey[] = [];
  for (const stop of stops) {
        const observed: ReturnType<typeof wristAt> = wristAt(stop.time);
        warnings.push(...(observed.warnings ?? []));
        if (!observed.success) {
          errors.push(...observed.errors);
          continue;
        }
        const wrist: IAutoMovieMotionHumanHand.IWrist = observed.value;
        const held: IAutoMovieRigidTransform = {
          position: wrist.point,
          rotation: wrist.rotation,
        };
        const digits: NonNullable<IAutoMovieMotionHumanPosture["digits"]> = {};
        for (const key of pressed) {
          const placed: ReturnType<typeof key.frame> = key.frame(stop.time);
          warnings.push(...(placed.warnings ?? []));
          if (!placed.success) {
            errors.push(...placed.errors);
            continue;
          }
          const frame: IAutoMovieRigidTransform = placed.value;
          const normal: IAutoMovieVector3 =
            AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
              x: 0,
              y: 1,
              z: 0,
            });
          digits[key.goal] = {
            point: placeAt(
              AutoMovieEngineRigidTransform.prepareLocalPoint(held)(
                AutoMovieEngineVector3.addScaled(
                  frame.position,
                  normal,
                  -key.travel * stop.depth,
                ),
              ),
            ),
            normal: turnAt(
              AutoMovieEngineRigidTransform.prepareLocalDirection(held)(
                normal,
              ),
            ),
            surface: key.surface,
            contact: true,
          };
        }
        targets.push({ time: stop.time, digits });
  }
  if (errors.length !== 0)
    return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  const tracks: IAutoMovieMotionHumanPreparedJoint[] = digitTracks(
      context,
      targets,
      command,
      audit === undefined ? undefined : (key: IDigitKey, pose: IAutoMoviePose): void => {
        const verified: ReturnType<typeof audit.verify> = audit.verify(pose, key.time, key.digits, chord!.axis);
        warnings.push(...(verified.warnings ?? []));
        if (!verified.success) errors.push(...verified.errors);
        poses.push(pose);
      },
    );
  if (errors.length !== 0) return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  const certified: ReturnType<NonNullable<typeof audit>["certify"]> | undefined = audit?.certify(tracks, poses, start, stops.at(-1)!.time);
  warnings.push(...(certified?.warnings ?? []));
  if (certified?.success === false) return { ...certified, ...(warnings.length === 0 ? {} : { warnings }) };
  const driven: ReturnType<typeof pressDrive> | undefined = drive === undefined
    ? undefined
    : pressDrive(context, keys[0]!.target, drive, stops);
  warnings.push(...(driven?.warnings ?? []));
  const metadata: Pick<ReturnType<typeof pressing>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (driven?.success === false) return { ...driven, ...metadata };
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks,
    drives: driven === undefined ? [] : [driven.value],
    events: [
      { name: "pressed", time: down },
      { name: "lifted", time: lifts },
    ],
    defaults: [...(hold === undefined ? [] : [hold.use]), ...(audit?.defaults ?? [])],
  });
  return { success: true, value, ...metadata };
}
