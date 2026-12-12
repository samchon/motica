import type {
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieMotionTrajectoryPartition,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSolveAirborneTakeoff,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineMotionAirborneRotation } from "../../../motion/AutoMovieEngineMotionAirborneRotation";
import { AutoMovieEngineMotionAirborneTakeoff } from "../../../motion/AutoMovieEngineMotionAirborneTakeoff";
import { prepareMotionTrajectoryPartition } from "../../motion-trajectory/partition/prepareMotionTrajectoryPartition";
import { isNativeAirborneHistory } from "../isNativeAirborneHistory";
import { prepareAirborneTakeoffJacobian } from "../prepareAirborneTakeoffJacobian";
import type { IOperation as IAirborneTakeoffTrialOperation } from "./IOperation";
import type { IPoint as IAirborneTakeoffTrialPoint } from "./IPoint";

/**
 * Evaluate shooting points with optional momentum sensitivities. A search point
 * is integrated under the embedded error estimate alone (the integration
 * tolerance). Only the judged evaluation runs the sampled dense momentum check on the
 * solution (`judged`), the one flight that is played back and refused or
 * accepted.
 * Parameter props: One unchanged physical history, flight and numerical budgets.
 * Parameter axes: Requested turning axes in the takeoff root frame.
 * Parameter frame: Their world orientation at takeoff.
 * Returns: Call-local trial, retarget and mesh-release operations.
 */
export function prepareAirborneTakeoffTrial(
  props: IAutoMovieSolveAirborneTakeoff.IProps,
  axes: IAutoMovieQuaternion,
  frame: IAutoMovieQuaternion,
): IAirborneTakeoffTrialOperation {
  const partition: IAutoMovieMotionTrajectoryPartition.IPartition | undefined =
    props.integration !== undefined && isNativeAirborneHistory(props.history)
      ? prepareMotionTrajectoryPartition(props.start, props.end)
      : undefined;
  const readJacobian: (
    end: IAutoMovieSolveAirborneTakeoff.IAngles,
    variations: readonly IAutoMovieVector3[],
  ) => number[][] = prepareAirborneTakeoffJacobian(axes);
  const flown: Pick<
    IAutoMovieIntegrateAirborneRotation.IProps,
    "history" | "start" | "end" | "q0" | "h" | "tolerance" | "partition"
  > = {
    history: props.history,
    start: props.start,
    end: props.end,
    q0: props.q0,
    h: props.h,
    tolerance: props.integration,
    partition,
  };
  const directions: IAutoMovieVector3[] = [0, 1, 2].map(
    (i: number): IAutoMovieVector3 =>
      AutoMovieEngineQuaternion.rotateVector(frame, {
        x: i === 0 ? 1 : 0,
        y: i === 1 ? 1 : 0,
        z: i === 2 ? 1 : 0,
      }),
  );
  const unwrap: (
    orientation: IAutoMovieIntegrateAirborneRotation.IFlight["orientation"],
  ) => IAutoMovieSolveAirborneTakeoff.IAngles =
    AutoMovieEngineMotionAirborneTakeoff.prepareUnwrapped(frame, props);
  const retarget: IAirborneTakeoffTrialOperation["retarget"] = (
    point: IAirborneTakeoffTrialPoint,
    target: readonly number[],
  ): IAirborneTakeoffTrialPoint => ({
    ...point,
    r: [
      point.end.somersault - target[0]!,
      point.end.tilt - target[1]!,
      point.end.twist - target[2]!,
    ],
  });
  const reuses = (
    point: IAirborneTakeoffTrialPoint | undefined,
    local: readonly number[],
    sensitive: boolean,
  ): point is IAirborneTakeoffTrialPoint =>
    point !== undefined &&
    (!sensitive || point.jacobian !== undefined) &&
    point.local.length === local.length &&
    local.every((v: number, i: number): boolean =>
      Object.is(v, point.local[i]),
    );
  return {
    retarget,
    clear: (): void => {
      partition?.leaves.splice(0);
    },
    evaluate: (
      local: readonly number[],
      target: readonly number[],
      sensitive: boolean,
      current?: IAirborneTakeoffTrialPoint,
      rejected?: IAirborneTakeoffTrialPoint,
      judged?: boolean,
    ): IAutoMovieResult<
      IAirborneTakeoffTrialPoint,
      IAutoMovieTrajectoryIntegrationError,
      AutoMovieEngineMotionAirborneTakeoff.IIntegratingFlight
    > => {
      if (judged !== true) {
        if (reuses(current, local, sensitive))
          return { success: true, value: retarget(current, target) };
        if (reuses(rejected, local, sensitive))
          return { success: true, value: retarget(rejected, target) };
      }
      const momentum = AutoMovieEngineQuaternion.rotateVector(frame, {
        x: local[0]!,
        y: local[1]!,
        z: local[2]!,
      });
      const integration = AutoMovieEngineMotionAirborneRotation.prepareIntegrate({
        ...flown,
        momentum,
        momentumTolerance: judged === true ? props.momentumTolerance : undefined,
        variations: sensitive ? directions : undefined,
      });
      const flight: IAutoMovieIntegrateAirborneRotation.IFlight = integration.value;
      if (!integration.success)
        return { ...integration, value: { flight, momentum } };
      const end: IAutoMovieSolveAirborneTakeoff.IAngles = unwrap(
        (t: number): IAutoMovieQuaternion =>
          AutoMovieEngineQuaternion.multiply(flight.orientation(t), axes),
      );
      const value = retarget(
        {
          local: [...local],
          end,
          r: [],
          flight,
          // Only Newton consumes angle derivatives. The judged flight still
          // carries the integrated momentum sensitivities for public playback.
          jacobian:
            sensitive && judged !== true
              ? readJacobian(end, flight.variations(props.end))
              : undefined,
        },
        target,
      );
      return { success: true, value };
    },
  };
}
