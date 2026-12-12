import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import type { ISeatedAnkleCrossChair } from "./ISeatedAnkleCrossChair";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the chair material once when the entered seat belongs to a prop. */
export function readSeatedAnkleCrossChair(
  context: IAutoMovieMotionHumanActionContext,
  end: number,
): IAutoMovieResult<ISeatedAnkleCrossChair | null, IAutoMovieMotionError> {
  const seat = context.entry.supports.find(({ part, kind }) => part === "seat" && kind === "seat")?.support;
  if (seat?.kind !== "prop") return { success: true, value: null };
  const reader = context.prop(seat.subject);
  const { prop } = reader;
  if (!(reader.restsThrough?.(context.offset + end) ?? (
      prop.motion === undefined && prop.poseAt === undefined && prop.hasArticulations !== true
    )))
    return refuseHumanMotion({
      kind: "affordance", axis: "seat", value: seat.subject,
      reason: "the chair must keep its geometry and placement through the complete crossing",
      fix: "complete the cross after the chair is at rest",
    });
  const shapes = prop.shapes;
  const value = shapes === undefined || shapes.length === 0
    ? null : { shapes, frame: reader.frame(context.offset) };
  return { success: true, value };
}
