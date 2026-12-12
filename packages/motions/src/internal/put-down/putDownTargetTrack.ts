import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type { IPutDownTargetTrack } from "./IPutDownTargetTrack";
import type { IPutDownTargetTrackMountsItem2 } from "./IPutDownTargetTrackMountsItem2";

/**
 * Find an authored motion track behind the receiver's declared mount chain.
 * The placement still verifies the displayed socket against this track.
 * Parameter context: Prop lookup on the performance.
 * Parameter receiver: The bound receiving prop.
 * Returns: The authored carrier and declared sockets to it, if any.
 */
export function putDownTargetTrack(
  context: Pick<IAutoMovieMotionHumanActionContext, "prop" | "offset">,
  receiver: IAutoMovieMotionHumanPropReader,
): IAutoMovieResult<IPutDownTargetTrack | undefined, IAutoMovieMotionError, null> {
  const visited: string[] = [];
  const mounts: IPutDownTargetTrackMountsItem2[] = [];
  let reader: IAutoMovieMotionHumanPropReader = receiver;
  while (!visited.includes(reader.prop.subject)) {
    visited.push(reader.prop.subject);
    if (reader.prop.motion !== undefined) return { success: true, value: { reader, mounts } };
    const mount: IAutoMovieMotionHumanProp.IMounted | undefined =
      reader.prop.mounted;
    if (mount === undefined) break;
    const parent: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, mount.prop);
    if (!parent.success) return parent;
    reader = parent.value;
    mounts.push({ parent: reader, point: mount.point });
  }
  return { success: true, value: undefined };
}
