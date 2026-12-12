import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

/** Resolve a named fixture root once after its placement proves rest. */
export function prepareCustodyFixtureFrame(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget | undefined,
  end: number,
): IAutoMovieMotionFrameTargetWorld | undefined {
  if (
    target?.type !== "root" ||
    target.entity === undefined ||
    target.entity === context.subject
  )
    return undefined;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, target.entity);
  // A root may belong to another performer or an independent entity.
  if (!binding.success) return undefined;
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  if (
    reader.prop.fixed !== true ||
    reader.restsThrough?.(context.offset + end) !== true
  )
    return undefined;
  return { type: "world", transform: reader.frame(context.offset) };
}
