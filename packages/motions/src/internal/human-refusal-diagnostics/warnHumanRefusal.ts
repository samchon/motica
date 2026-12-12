import type { IAutoMovieMotionHumanRefusal } from "@automovie/interface";

/**
 * Report a human refusal as a console warning instead of aborting film
 * preparation.
 */
export function warnHumanRefusal(
  refusal: Pick<IAutoMovieMotionHumanRefusal, "message">,
): void {
  console.warn(`[AutoMovieMotionHumanRefusal] ${refusal.message}`);
}
