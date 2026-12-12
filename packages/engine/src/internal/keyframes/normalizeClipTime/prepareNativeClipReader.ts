import type {
  AutoMovieMotionLoop,
  AutoMovieMotionSampleSide,
} from "@automovie/interface";

import { preparePlaybackTime } from "../motion-sampling/preparePlaybackTime";
import type { ClipReader } from "./ClipReader";

export function prepareNativeClipReader(
  duration: number,
  loop: AutoMovieMotionLoop,
  side: AutoMovieMotionSampleSide,
): ClipReader {
  const prepared: ReturnType<typeof preparePlaybackTime> = preparePlaybackTime({
    source: { start: 0, end: Math.max(0, duration) },
    placement: { offset: 0, scale: 1 },
    loop: duration > 0 ? loop : "none",
    parent: { start: -Infinity, end: Infinity },
  });
  if (!prepared.success) throw new Error(prepared.errors.map(({ fix }) => fix).join(" "));
  return prepared.value(side);
}
