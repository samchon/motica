import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

/** Bind the seated body's declared chair as a fixed external collider. */
export function prepareWardrobeFootSeat(
  context: IAutoMovieMotionHumanActionContext,
): IAutoMovieResult<IAutoMovieMotionHumanColliders.IExternal | undefined, IAutoMovieMotionError, null> {
  const bearing: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    context.entry.supports.find(({ kind }): boolean => kind === "seat");
  if (bearing?.support.kind !== "prop") return { success: true, value: undefined };
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(
    context, bearing.support.subject, context.entry.time - context.offset,
  );
  if (!bound.success) return bound;
  const chair: IAutoMovieMotionHumanPropReader = bound.value;
  const value: IAutoMovieMotionHumanColliders.IExternal = {
    subject: chair.prop.subject,
    part: "seat",
    pose: chair.frame(context.entry.time),
    shapes: chair.prop.shapes ?? [],
    rigid: true,
  };
  return { ...bound, value };
}
