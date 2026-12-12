import type { IAutoMovieConstraintError, IAutoMovieShot } from "@automovie/interface";

import { motionTakeConstraint } from "./motionTakeConstraint";

/** Compare the compiled source clock with the duration authorized by the chosen shot. */
export function readMotionTakeDurationFinding(
  shot: string,
  end: number,
  shots: readonly Pick<IAutoMovieShot, "id" | "duration">[],
  path: string,
): IAutoMovieConstraintError | undefined {
  const duration: number | undefined = shots.find((authored): boolean => authored.id === shot)?.duration;
  if (end === duration) return undefined;
  return motionTakeConstraint(path, { shot, performanceSeconds: end, shotSeconds: duration ?? null },
    "The compiled performance and its source shot have the same duration.",
    `take-anchor: Human and editorial durations differ for ${shot}`,
    "Keep the motion and edited shot on the same authorized source clock.");
}
