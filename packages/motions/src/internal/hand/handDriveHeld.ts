import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  IAutoMovieAffordance,
  IAutoMovieHumanDigitGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { prepareHeldDigits } from "../held-prop/prepareHeldDigits";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import type { IDigitKey } from "./IDigitKey";
import { digitTracks } from "./digitTracks";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Drives the hinge or slider of a held prop with the pad of one digit. Use it
 * for a lever, a trigger or a scissor grip already in the holding hand. Use
 * {@link press} for a straight press on a separate surface or
 * `AutoMovieMotionHumanGrip.drive` for an operation with the other arm.
 */
export function handDriveHeld<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IDriveHeld<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { phases, prop, side, by } = props;
  const grip: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    side,
    prop,
  );
  if (!grip.success) return grip;
  const held: NonNullable<typeof grip.value> = grip.value;
  const contact: IAutoMovieAffordance | undefined = held.affordances.find(
    (a: IAutoMovieAffordance): boolean => a.id === by.site,
  );
  const joint: IAutoMovieAffordance | undefined = held.affordances.find(
    (a: IAutoMovieAffordance): boolean => a.id === contact?.rides,
  );
  if (
    joint === undefined ||
    joint.travel === undefined ||
    (joint.kind !== "hinge" && joint.kind !== "slider")
  )
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "by.site",
      value: by.site,
      reason:
        "the digit needs a site riding a hinge or slider that declares its travel",
      fix: "name the contacted site on the prop's driven joint",
    }]);
  const start: number = phases.time(props.start);
  const driven: number = phases.time(props.time);
  const release: number = phases.time(props.holdEnd);
  const end: number = phases.time(props.end);
  if (!(start < driven && driven <= release && release < end))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "at",
      value: [start, driven, release, end],
      reason: "the joint needs a positive movement and return window",
      fix: "give instants in the order from < at <= until < to",
    }], start);
  const rest: number =
    context.prop(prop).state?.(context.offset)?.[joint.id] ?? 0;
  const declared: number = joint.travel;
  // The joint rests at `from` and `to` and stands at its travel from `at`
  // to `until`, stops all, so it moves minimum-jerk between.
  const stops: { time: number; value: number }[] = [
    { time: start, value: rest },
    { time: driven, value: declared },
    ...(release === driven ? [] : [{ time: release, value: declared }]),
    { time: end, value: rest },
  ];
  // The pad's goal on the hand at each stop: the contact ridden at that
  // stop's travel.
  const bound: ReturnType<typeof prepareHeldDigits> =
    prepareHeldDigits(
      context,
      held,
      [{ articulation: joint.id, to: declared, by }],
      [
        {
          prop,
          articulation: joint.id,
          start: start / phases.end,
          end: end / phases.end,
          travel: (t: number): number =>
            t === driven || t === release ? declared : rest,
        },
      ],
    );
  if (!bound.success) return bound;
  const digits: (
    t: number,
  ) => Partial<Record<AutoMovieHumanDigit, IAutoMovieHumanDigitGoal>> = bound.value;
  const value: ReturnType<typeof prepareHumanPart> = prepareHumanPart({
    tracks: digitTracks(
      context,
      stops.map(
        (stop: { time: number; value: number }): IDigitKey => ({
          time: stop.time,
          digits: digits(stop.time),
        }),
      ),
      "AutoMovieMotionHumanHand.driveHeld",
    ),
    drives: [
      {
        prop,
        articulation: joint.id,
        travel: prepareHumanCurve({
          type: "scalar",
          keys: stops.map(
            (stop: {
              time: number;
              value: number;
            }): AutoMovieEngineMotionKeyCurve.IKey => ({
              type: "stop",
              time: stop.time,
              value: stop.value,
            }),
          ),
        }),
      },
    ],
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(grip.warnings ?? []), ...(bound.warnings ?? [])];
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
