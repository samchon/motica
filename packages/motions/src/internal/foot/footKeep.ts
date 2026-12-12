import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareLiveHumanLegGoal as prepareHumanLegGoal } from "../pool-transitions/prepareLiveHumanLegGoal";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { forward } from "./forward";

/**
 * Keeps a foot's existing floor plant until a named release.
 */
export function footKeep<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFoot.IKeep<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time("start");
  const end: number = props.phases.time(props.end);
  const window: ReturnType<typeof forward> = forward(context, props.end, start, end);
  if (!window.success) return window;
  const foot: IAutoMovieMotionHumanEntryState.IFoot =
    props.side === "left" ? context.entry.feet.left : context.entry.feet.right;
  const support: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    context.entry.supports.find(
      (entry: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        entry.part === `${props.side}Foot` &&
        entry.kind === "plant" &&
        entry.support.kind === "ground",
    );
  if (!foot.planted || support === undefined) return { success: true, value: prepareHumanPart({}) };
  const goal: IAutoMovieHumanLimbGoal = prepareHumanLegGoal(
    context.body,
    props.side,
  )(context.entry.posture, foot, true);
  const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    body: context.body,
    limb: `${props.side}Leg`,
    start,
    end,
    command: "AutoMovieMotionHumanFoot.keep",
    ...(context.work === undefined ? {} : { work: context.work }),
    keys: [start, end].map(
      (time: number): IHumanLimbKey => ({
        type: "stop",
        time,
        goal: { ...goal, rotation: foot.rotation },
        pose: context.entry.pose,
      }),
    ),
  });
  if (!track.success) return track;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [track.value],
    contacts: [
      {
        ...support,
        start: start / props.phases.end,
        end: end / props.phases.end,
      },
    ],
  });
  return { ...track, value };
}
