import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import type { IHumanWalkPlan } from "../walk-footprints/IHumanWalkPlan";
import { prepareHumanWalk } from "../walk-step-schedule/prepareHumanWalk";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Places a prepared walk in its locomotion window over the entered pose.
 *
 * Refuses a window that ends before the walk arrives.
 */
export function placeWalk<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  plan: IHumanWalkPlan,
  props: IAutoMovieMotionHumanStep.IMeasureLocomote,
  window: IAutoMovieMotionHumanStep.ILocomoteWindow<Instant>,
  start: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError> {
  const end: number = window.phases.time(window.end);
  const arrival: number = start + plan.end;
  const entered: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases: window.phases });
  if (end < arrival)
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "end",
      value: end,
      feasible: {
        kind: "range",
        minimum: arrival,
        maximum: null,
        unit: "s",
      },
      reason: `the walk takes ${plan.end} s from ${start} s, and its window ends at ${end} s`,
      fix: "end the window later, by the walk's prepared duration",
    }), value: entered };
  const placed: ReturnType<typeof prepareHumanWalk> = prepareHumanWalk(context, plan, props, start, window.phases.end);
  if (!placed.success) return { ...placed, value: entered };
  return { ...placed, value: joinHumanParts([
    {
      ...entered,
      // The entered arms and fingers are the walk's fallback pose.
      tracks: entered.tracks.map(
        (track): IAutoMovieMotionHumanPreparedTrack => {
          if (track.type !== "joint") return track;
          const channel: ReturnType<typeof motionHumanChannel> = motionHumanChannel(track.bone);
          return channel.endsWith("Arm") || channel.endsWith("Hand")
            ? { ...track, driven: false }
            : track;
        },
      ),
      contacts: entered.contacts.filter(
        (contact: IAutoMovieMotionHumanPreparedContact): boolean =>
          contact.part !== "leftFoot" && contact.part !== "rightFoot",
      ),
    },
    placed.value,
  ]) };
}
