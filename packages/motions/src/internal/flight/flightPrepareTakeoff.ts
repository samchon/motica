import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareHumanFlightTakeoff } from "../jump/prepareHumanFlightTakeoff";
import { prepareHumanAuthoringResult } from "../part-composition/prepareHumanAuthoring";

/**
 * Place a push on the clock determined by the flight that follows it.
 *
 * AutoMovie 23f45cfe81, prepareHumanFlightTakeoff and
 * prepareHumanFlightOneFootSupport, store the released pose separately
 * from the push. Only that hold changes length. Contact shares encode
 * absolute seconds against the original duration.
 */
export function flightPrepareTakeoff<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.ITakeoff<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanFlight.IPreparedTakeoff, IAutoMovieMotionError, null> {
  const push: ReturnType<typeof prepareHumanFlightTakeoff<Instant>> =
    prepareHumanFlightTakeoff(context, props);
  if (!push.success) return push;
  const accepted: typeof push = push;
  const part: IAutoMovieMotionHumanPreparedPart = push.value;
  const release: number = part.events[0]!.time;
  const original: number = props.phases.end;
  if (release === original)
    return refuseHumanMotion({
      kind: "parameter", axis: "time", value: release,
      reason: "the takeoff needs a release pose for the following flight",
      fix: "leave a flight interval after the push on the initial clock",
    }, context.offset + release);
  const value: IAutoMovieMotionHumanFlight.IPreparedTakeoff = { part, compose };
  return { ...push, value };

  function compose(
    plan: Parameters<IAutoMovieMotionHumanFlight.IPreparedTakeoff["compose"]>[0],
  ): ReturnType<IAutoMovieMotionHumanFlight.IPreparedTakeoff["compose"]> {
    const { phases, parts }: typeof plan = plan;
    let end: number = release;
    let complete: boolean = true;
    for (const outcome of parts) {
      const next: IAutoMovieMotionHumanPreparedPart | null =
        "success" in outcome ? outcome.value : outcome;
      if (next !== null)
        for (const track of next.tracks) end = Math.max(end, track.end);
      if ("success" in outcome && !outcome.success) {
        complete = false;
        break;
      }
    }
    if (complete) {
      if (phases.end < end)
        return refuseHumanMotion({
          kind: "parameter", axis: "end", value: phases.end,
          reason: "the action ends before the prepared push and flight",
          fix: "end the action at or after the last flight track",
        }, context.offset + phases.end);
      end = phases.end;
    }
    function contacts(
      source: IAutoMovieMotionHumanPreparedPart,
      duration: number,
    ): readonly IAutoMovieMotionHumanPreparedContact[] {
      if (duration === end) return source.contacts;
      return source.contacts.flatMap(
        (contact: IAutoMovieMotionHumanPreparedContact): IAutoMovieMotionHumanPreparedContact[] => {
          const start: number = contact.start * duration;
          if (start >= end) return [];
          return [{ ...contact, start: start / end, end: Math.min(1, contact.end * duration / end) }];
        },
      );
    }
    const base: IAutoMovieMotionHumanPreparedPart = end === original ? part : {
      ...part,
      tracks: part.tracks.flatMap(
        (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack[] =>
          track.start < release ? [track] : end === release ? [] : [{ ...track, end }],
      ),
      contacts: contacts(part, original),
    };
    return prepareHumanAuthoringResult(context, {
      ...plan,
      phases: end === phases.end ? phases : { ...phases, end },
      base: { ...accepted, value: base },
      parts: end === phases.end ? parts : parts.map(
        (outcome: IAutoMovieMotionHumanAuthoring.IPartOutcome): IAutoMovieMotionHumanAuthoring.IPartOutcome => {
          if (!("success" in outcome)) return { ...outcome, contacts: contacts(outcome, phases.end) };
          if (outcome.value === null) return outcome;
          return { ...outcome, value: { ...outcome.value, contacts: contacts(outcome.value, phases.end) } };
        },
      ),
    });
  }
}
