import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { HumanFootRotation } from "../foot-support/HumanFootRotation";
import { humanFootHeadingPitch } from "../foot-support/humanFootHeadingPitch";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { prepareLiveHumanLegGoal as prepareHumanLegGoal } from "../pool-transitions/prepareLiveHumanLegGoal";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import type { ITurning } from "./ITurning";
import { prepareSplit } from "./prepareSplit";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A planted foot turned about one sole socket, as a leg track keyed in the
 * world: the socket kept on its entry floor point, one attitude axis turned
 * by `turn` from the entry's and the other kept at the entry's.
 *
 * Keys stand at the turn's stops. The ankle swings on an arc about the
 * socket, which a curve through two keys follows along their chord, so each
 * turning segment is split by pass keys at equal seconds until the turn
 * between neighbours is at most the angle whose chord sags the film's slip
 * bound at the socket's distance `r` from the ankle, `2 acos(1 - SLIP / r)`
 * (the sagitta of a circular arc). `turn` is read at keys alone.
 */
export function turned<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props:
    | IAutoMovieMotionHumanFoot.IRock<Instant>
    | IAutoMovieMotionHumanFoot.IPivot<Instant>,
  turning: ITurning,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const foot: IAutoMovieMotionHumanEntryState.IFoot =
    props.side === "left" ? context.entry.feet.left : context.entry.feet.right;
  if (!foot.planted)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "side",
      value: props.side,
      reason: `the ${props.side} foot does not enter planted`,
      fix: "plant the foot first (the base or Foot.plant) or turn the other foot",
    }], 0, foot.ankle);
  const offset: IAutoMovieVector3 = prepareHumanFootOffset(
    context.body,
    props.side,
    props.point,
  )();
  const leg: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
    context.body,
    props.side,
  );
  const attitude: { heading: number; pitch: number } = humanFootHeadingPitch(
    foot.rotation,
  );
  const socket: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    foot.ankle,
    AutoMovieEngineQuaternion.rotateVector(foot.rotation, offset),
  );
  const step: number =
    (2 *
      Math.acos(
        Math.max(
          -1,
          1 -
            AutoMovieEngineFilmTolerance.SLIP /
              AutoMovieEngineVector3.length(offset),
        ),
      ) *
      180) /
    Math.PI;
  const split: (start: number, end: number) => number = prepareSplit(
    turning,
    step,
  );
  const stops: number[] = turning.stops.filter(
    (time: number, i: number): boolean =>
      i === 0 || time > turning.stops[i - 1]!,
  );
  const times: { type: "stop" | "pass"; time: number }[] = stops.flatMap(
    (time: number, i: number): { type: "stop" | "pass"; time: number }[] => {
      if (i === 0) return [{ type: "stop", time }];
      const start: number = stops[i - 1]!;
      const count: number = split(start, time);
      return Array.from(
        { length: count },
        (_: unknown, k: number): { type: "stop" | "pass"; time: number } => ({
          type: k === count - 1 ? "stop" : "pass",
          time: start + ((k + 1) * (time - start)) / count,
        }),
      );
    },
  );
  const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    body: context.body,
    limb: `${props.side}Leg`,
    start: stops[0]!,
    end: stops[stops.length - 1]!,
    command: turning.command,
    ...(context.work === undefined ? {} : { work: context.work }),
    keys: times.map(
      (at: (typeof times)[number]): IHumanLimbKey => {
        const added: number = turning.turn(at.time);
        const rotation: IAutoMovieQuaternion = HumanFootRotation(
          attitude.heading + (turning.axis === "heading" ? added : 0),
          attitude.pitch +
            (turning.axis === "pitch" ? added : (turning.pitch?.(at.time) ?? 0)),
        );
        return {
          type: at.type,
          time: at.time,
          goal: {
            ...leg(
              context.entry.posture,
              {
                rotation,
                ankle: AutoMovieEngineVector3.subtract(
                  socket,
                  AutoMovieEngineQuaternion.rotateVector(rotation, offset),
                ),
              },
              true,
            ),
            rotation,
          },
          pose: context.entry.pose,
        };
      },
    ),
  });
  return track.success ? { ...track, value: prepareHumanPart({ tracks: [track.value] }) } : track;
}
