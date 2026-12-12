import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieResult,
} from "@automovie/interface";

import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { readHumanHeldPoint } from "../held-prop/prepareHumanHeldPoint";
import { readStrikingHeldFrame } from "../striking-held/readStrikingHeldFrame";

/** Read the face point and perpendicular face and shaft axes of a held racket. */
export function readHeldRacket(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  implement: string,
): IAutoMovieResult<IAutoMovieMotionHumanStrikingHeld.ITool, IAutoMovieMotionError, null> {
  const held: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    side,
    implement,
  );
  if (!held.success) return held;
  const tool: ReturnType<typeof readStrikingHeldFrame> =
    readStrikingHeldFrame(held.value, {
      tip: "face",
      edge: "face",
      from: "grip",
    }, context.entry.time);
  if (!tool.success) return tool;
  const point: ReturnType<typeof readHumanHeldPoint> = readHumanHeldPoint(held.value);
  const axis: ReturnType<typeof point> = point("sweetSpot", context.entry.time);
  if (!axis.success) return axis;
  const edge: ReturnType<typeof point> = point("face", context.entry.time);
  if (!edge.success) return edge;
  return {
    ...tool,
    value: { ...tool.value, axis: axis.value.direction, edge: edge.value.direction },
  };
}
