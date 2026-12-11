import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import type { IHumanGazePreparation as IGaze } from "./IHumanGazePreparation";
import type { IHumanGazeShares } from "./IHumanGazeShares";
import type { IHumanGazeShift as IShift } from "./IHumanGazeShift";
import { prepareHumanGazeDirection } from "./prepareHumanGazeDirection";
import { prepareHumanGazeSaccade } from "./prepareHumanGazeSaccade";
import { prepareHumanGazeTurn } from "./prepareHumanGazeTurn";
import { prepareSplitHumanGaze } from "./prepareSplitHumanGaze";

/**
 * A gaze shift's direction, split and turn times on a posture.
 */
export function prepareHumanGazeShift(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanLook.IMeasure, "target" | "recruit">,
  read: IGaze,
  target: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.target }),
): (t: number, posture?: IAutoMovieMotionHumanPosture) => IAutoMovieResult<IShift, IAutoMovieMotionError, null> {
  const split: IHumanGazeShares = read.shares;
  const recruit: IAutoMovieMotionHumanGaze.Recruit = props.recruit ?? "auto";
  const directed: ReturnType<typeof prepareHumanGazeDirection> =
    prepareHumanGazeDirection(context.body);
  const splitted: ReturnType<typeof prepareSplitHumanGaze> =
    prepareSplitHumanGaze(recruit, split);
  const saccade: ReturnType<typeof prepareHumanGazeSaccade> =
    prepareHumanGazeSaccade(read.timing);
  const turn: ReturnType<typeof prepareHumanGazeTurn> = prepareHumanGazeTurn(
    read.timing,
  );
  return (
    t: number,
    posture: IAutoMovieMotionHumanPosture = context.entry.posture,
  ): IAutoMovieResult<IShift, IAutoMovieMotionError, null> => {
    const frame: ReturnType<typeof target> = target(t);
    if (!frame.success) return frame;
    const direction: IAutoMovieMotionHumanGaze.IDirectionResult = directed(
      posture,
      frame.value.position,
    );
    const parts: IAutoMovieMotionHumanGaze.ISplit = splitted(
      direction.yaw,
      direction.pitch,
    );
    const value: IShift = {
      posture,
      point: AutoMovieEngineVector3.copy(frame.value.position),
      measured: {
        yaw: direction.yaw,
        pitch: direction.pitch,
        // The eye's own saccade saturates near twice its share in head-free
        // gaze shifts, the head carrying the rest (Freedman and Sparks 1997).
        eyes: saccade(
          Math.min(Math.hypot(direction.yaw, direction.pitch), 2 * split.eyes),
        ),
        head: turn(Math.hypot(parts.head.yaw, parts.head.pitch)),
        trunk: turn(parts.trunk),
      },
      split: parts,
    };
    return { ...frame, value };
  };
}
