import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionPropLaunch,
} from "@automovie/interface";

import type { IApproach as IHumanPropCatchHandsApproach } from "./IApproach";

/**
 * Select the owning capture's gripping parts at the exact superseding
 * instant.
 */
export function forLaunch(
  launch: IAutoMovieMotionPropLaunch,
  grips: readonly IAutoMovieMotionHumanPerformanceState.IGrip[],
  capturedAt: number | undefined,
): readonly IHumanPropCatchHandsApproach[] {
  if (capturedAt === undefined || launch.sphere === undefined) return [];
  return grips.flatMap(
    (grip: IAutoMovieMotionHumanPerformanceState.IGrip): IHumanPropCatchHandsApproach[] => {
      const start: number | undefined = grip.caught?.handContactStart;
      if (grip.retained === undefined && grip.caught !== undefined && grips.some(
        (hold: IAutoMovieMotionHumanPerformanceState.IGrip): boolean =>
          hold.retained === true && hold.caught === grip.caught && hold.side === grip.side &&
          hold.subject === grip.subject && hold.start === grip.start,
      )) return [];
      return grip.start === capturedAt &&
        grip.caught?.launch === launch &&
        start !== undefined
        ? [{ subject: grip.subject, side: grip.side, start, end: capturedAt }]
        : [];
    },
  );
}
