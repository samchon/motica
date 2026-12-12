import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IHumanTravelObstacle } from "./IHumanTravelObstacle";
import type { IHumanTravelClearance } from "./IHumanTravelClearance";

/** Read endpoints and closest swept-chord witnesses of a timed floor route. */
export function measureHumanTravelClearance(
  read: (t: number) => IAutoMovieVector3,
  start: number,
  end: number,
  step: number,
  obstacles: readonly IHumanTravelObstacle[],
  radius: number,
  knots: readonly number[] = [],
): IAutoMovieResult<IHumanTravelClearance | undefined, IAutoMovieMotionError, null> {
  const cells: number = Math.ceil((end - start) / step);
  if (!Number.isSafeInteger(cells) || cells < 0 || !(step > 0))
    return refuseHumanMotion({
      kind: "parameter", axis: "avoid.clearance", value: { start, end, step },
      reason: "the travel clearance sampling clock has no representable interval count",
      fix: "shorten the authored travel window or give a finite positive travel rate",
    }, start);
  const landmarks: number[] = [...new Set([
    ...knots,
    ...obstacles.flatMap((obstacle: IHumanTravelObstacle): readonly number[] => obstacle.knots ?? []),
  ])].filter((time: number): boolean => start < time && time < end).sort((a, b) => a - b);
  let nearest: IHumanTravelClearance | undefined;
  let before: number = start;
  let from: IAutoMovieVector3 = read(start);
  for (const obstacle of obstacles) witness(from, before, obstacle);
  let mark: number = 0;
  for (let i: number = 1; i <= cells;) {
    while ((landmarks[mark] ?? Infinity) <= before) ++mark;
    const tick: number = i === cells ? end : start + i * step;
    const time: number = Math.min(tick, landmarks[mark] ?? Infinity);
    if (time === tick) ++i;
    const point: IAutoMovieVector3 = read(time);
    for (const obstacle of obstacles) {
      witness(point, time, obstacle);
      const share: number = obstacle.closest(from, point, before, time);
      if (share <= 0 || share >= 1) continue;
      const closest: number = before + share * (time - before);
      // Curved and retimed paths read the actual pose at the candidate time.
      witness(read(closest), closest, obstacle);
    }
    before = time;
    from = point;
  }
  return { success: true, value: nearest };

  function witness(point: IAutoMovieVector3, time: number, obstacle: IHumanTravelObstacle): void {
    const gap: number = obstacle.distance(point, time) - radius;
    if (nearest === undefined || gap < nearest.gap)
      nearest = { gap, point, time, obstacle };
  }
}
