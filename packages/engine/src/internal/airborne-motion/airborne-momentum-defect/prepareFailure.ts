import type {
  IAutoMovieAirborneIntegrationContext,
  IAutoMovieIntegrateAirborneRotation,
  IAutoMoviePrincipalTensorFrame,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { MomentumTolerance } from "./MomentumTolerance";
import { physicalScale } from "./physicalScale";

/**
 * Add physical snapshots to a refused airborne integration.
 *
 * The history supplies the unresolved interval's start, the trial endpoint
 * and the first failed probe. Secondary history failures are recorded alongside
 * the original numerical finding.
 */
export function prepareFailure(
  history: IAutoMovieIntegrateAirborneRotation.IHistory,
  momentum: IAutoMovieVector3,
  tolerance: MomentumTolerance | undefined,
): (
  error: IAutoMovieTrajectoryIntegrationError,
) => IAutoMovieTrajectoryIntegrationError {
  const target: IAutoMovieVector3 = {
    x: momentum.x,
    y: momentum.y,
    z: momentum.z,
  };
  const budget: MomentumTolerance | undefined =
    tolerance === undefined
      ? undefined
      : { relative: tolerance.relative, absolute: tolerance.absolute };
  const momentumScale: number | null =
    budget === undefined
      ? null
      : physicalScale(target, budget.relative, budget.absolute);
  return (
    error: IAutoMovieTrajectoryIntegrationError,
  ): IAutoMovieTrajectoryIntegrationError => {
    const startRate = error.rejection?.start;
    const endRate = error.rejection?.end;
    const probe = error.rejection?.probe;
    const trialEnd: number | null =
      error.rejection === undefined ? null : error.time + error.rejection.step;
    const context: IAutoMovieAirborneIntegrationContext = {
      targetMomentum: target,
      momentumBudget: budget ?? null,
      momentumScale,
      startPrincipalMoments: null,
      startPrincipalRotation: null,
      startRelativeMomentum: null,
      startHistoryError: null,
      startOrientation:
        startRate === undefined
          ? null
          : { ...startRate.q },
      startBodyRate:
        startRate === undefined
          ? null
          : { ...startRate.w },
      trialEndTime: trialEnd,
      endPrincipalMoments: null,
      endPrincipalRotation: null,
      endRelativeMomentum: null,
      endHistoryError: null,
      endOrientation:
        endRate === undefined
          ? null
          : { ...endRate.q },
      endBodyRate:
        endRate === undefined ? null : { ...endRate.w },
      failedProbeTime: probe?.time ?? null,
      principalMoments: null,
      principalRotation: null,
      relativeMomentum: null,
      denseOrientation:
        probe === undefined
          ? null
          : { ...probe.q },
      denseBodyRate:
        probe === undefined ? null : { ...probe.w },
      historyError: null,
    };
    try {
      const start: IAutoMovieIntegrateAirborneRotation.IInstant = history(
        error.time,
      );
      const { moments, rotation }: IAutoMoviePrincipalTensorFrame = start.inertia;
      context.startPrincipalMoments = { ...moments };
      context.startPrincipalRotation = { ...rotation };
      context.startRelativeMomentum = { ...start.relative };
    } catch (problem) {
      context.startHistoryError =
        problem instanceof Error
          ? problem.message
          : "History query threw a non-Error value";
    }
    if (trialEnd !== null) {
      try {
        const end: IAutoMovieIntegrateAirborneRotation.IInstant =
          history(trialEnd);
        const { moments, rotation }: IAutoMoviePrincipalTensorFrame = end.inertia;
        context.endPrincipalMoments = { ...moments };
        context.endPrincipalRotation = { ...rotation };
        context.endRelativeMomentum = { ...end.relative };
      } catch (problem) {
        context.endHistoryError =
          problem instanceof Error
            ? problem.message
            : "History query threw a non-Error value";
      }
    }
    if (probe !== undefined) {
      try {
        const instant: IAutoMovieIntegrateAirborneRotation.IInstant = history(
          probe.time,
        );
        const { moments, rotation }: IAutoMoviePrincipalTensorFrame = instant.inertia;
        context.principalMoments = { ...moments };
        context.principalRotation = { ...rotation };
        context.relativeMomentum = { ...instant.relative };
      } catch (problem) {
        context.historyError =
          problem instanceof Error
            ? problem.message
            : "History query threw a non-Error value";
      }
    }
    return {
      ...error,
      reason: `${error.reason}; airborne ${JSON.stringify(context)}`,
      airborne: context,
    };
  };
}
