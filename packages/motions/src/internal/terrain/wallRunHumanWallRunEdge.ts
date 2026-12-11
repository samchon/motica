import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The middle of a wall's top front edge, world metres.
 */
export function wallRunHumanWallRunEdge(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
  id: string,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  if (
    readHumanFrameProp(context, subject)?.prop.affordances?.some(
        (item: IAutoMovieAffordance): boolean => item.id === id,
      ) !== true
  )
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "top",
      value: id,
      reason: `${subject} has no top ${id}`,
      fix: "stage the performer against a fixed wall within reach",
    }, context.offset);
  const frame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "site", entity: subject, site: id },
  })(0);
  return frame.success ? { ...frame, value: frame.value.position } : frame;
}
