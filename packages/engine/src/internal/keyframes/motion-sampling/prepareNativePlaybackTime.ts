import type { INativePlaybackTime } from "./INativePlaybackTime";
import { preparePlaybackClock } from "./preparePlaybackClock";
import { scalarSecond } from "./scalarSecond";

/** Prepare native clip sampling with only the local second as output. */
export function prepareNativePlaybackTime(
  clip: INativePlaybackTime,
): (t: number) => number {
  const end: number = Math.max(0, clip.duration);
  const prepared: ReturnType<typeof preparePlaybackClock<number>> =
    preparePlaybackClock(
      {
        source: { start: 0, end },
        placement: { offset: 0, scale: 1 },
        loop: end > 0 ? clip.loop : "none",
        parent: { start: -Infinity, end: Infinity },
      },
      scalarSecond,
    );
  if (!prepared.success) throw new Error(prepared.errors.map(({ fix }) => fix).join(" "));
  return prepared.value.bind("after");
}
