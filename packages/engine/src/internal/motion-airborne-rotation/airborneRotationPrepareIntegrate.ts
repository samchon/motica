import type {
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import { AutoMovieEngineMotionTrajectory } from "../../motion/AutoMovieEngineMotionTrajectory";
import { prepareAirborneMomentumDefect } from "../airborne-motion/airborne-momentum-defect/prepareAirborneMomentumDefect";
import { prepareFailure as airborneMomentumDefectPrepareFailure } from "../airborne-motion/airborne-momentum-defect/prepareFailure";
import { airborneInstantFactor } from "../airborne-motion/airborneInstantFactor";
import { isNativeAirborneHistory } from "../airborne-motion/isNativeAirborneHistory";
import { prepareAirborneRotationFlight } from "../airborne-motion/prepareAirborneRotationFlight";
import { solveAirborneInvariant } from "../airborne-motion/solveAirborneInvariant";
import type { IPreparedPhysicalInertiaFactor } from "../physical-inertia/IPreparedPhysicalInertiaFactor";
import { prepareInverseTensor } from "./prepareInverseTensor";

/**
 * The root orientation of a body in flight, from its angular momentum about the
 * centre of mass, constant while nothing touches it, and the shape the body
 * takes at each instant (#3426).
 */
export function airborneRotationPrepareIntegrate(
  props: IAutoMovieIntegrateAirborneRotation.IProps,
): IAutoMovieResult<IAutoMovieIntegrateAirborneRotation.IFlight, IAutoMovieTrajectoryIntegrationError> {
  const { history, momentum } = props;
  const variations: readonly IAutoMovieVector3[] = props.variations ?? [];
  if (props.momentumTolerance !== undefined && props.tolerance === undefined)
    throw new Error(
      "Airborne momentum error control requires adaptive integration",
    );

  // Native construction alone is insufficient: the exact solver additionally
  // requires its history owner's whole-curve constant proof. Unsupported
  // controls, tangents and physical classes keep the original numeric path.
  if (isNativeAirborneHistory(history)) {
    const invariant: IAutoMovieIntegrateAirborneRotation.IFlight | undefined =
      solveAirborneInvariant(props);
    if (invariant !== undefined) return { success: true, value: invariant };
  }

  // Sensitivities guide Newton but do not feed the physical orientation.
  // A same-unit matrix block controls their Frobenius error independently;
  // the maximum with q's original RMS can never dilute its physical budget.
  const tolerance:
    | IAutoMovieIntegrateMotionTrajectory.ITolerance
    | undefined =
    props.tolerance === undefined
      ? undefined
      : {
          ...props.tolerance,
          blocks: variations.length === 0 ? [] : [3 * variations.length],
        };
  const trajectory = AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
      f: (
        t: number,
        x: readonly number[],
        q: IAutoMovieQuaternion | null,
      ): IAutoMovieIntegrateMotionTrajectory.IRate => {
        const instant: IAutoMovieIntegrateAirborneRotation.IInstant =
          history(t);
        const back: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
          q!,
        );
        const carried: IAutoMovieVector3 =
          AutoMovieEngineQuaternion.rotateVector(back, momentum);

        // Owned unobserved tensors need no principal axes. A public or foreign
        // instant keeps its original mutable-principal semantics.
        const factor: IPreparedPhysicalInertiaFactor | undefined =
          airborneInstantFactor(instant);
        const solve: (vector: IAutoMovieVector3) => IAutoMovieVector3 =
          factor === undefined
            ? prepareInverseTensor(instant.inertia)
            : factor.solve;
        const rootMomentum: IAutoMovieVector3 =
          AutoMovieEngineVector3.subtract(carried, instant.relative);
        const w: IAutoMovieVector3 = solve(rootMomentum);

        // Forward sensitivity, q(L + dL) = q(L) exp(eta / 2): differentiating
        // q' = q w / 2 gives eta' = -w x eta + I^-1((R^T L) x eta + R^T dL).
        const dx: number[] = [];
        for (let i: number = 0; i < variations.length; i++) {
          const offset: number = 3 * i;
          const etaX: number = x[offset]!;
          const etaY: number = x[offset + 1]!;
          const etaZ: number = x[offset + 2]!;
          const forcing: IAutoMovieVector3 =
            AutoMovieEngineQuaternion.rotateVector(back, variations[i]!);
          const tangentMomentum: IAutoMovieVector3 = {
            x: carried.y * etaZ - carried.z * etaY + forcing.x,
            y: carried.z * etaX - carried.x * etaZ + forcing.y,
            z: carried.x * etaY - carried.y * etaX + forcing.z,
          };
          const changed: IAutoMovieVector3 = solve(tangentMomentum);
          dx.push(
            changed.x - (w.y * etaZ - w.z * etaY),
            changed.y - (w.z * etaX - w.x * etaZ),
            changed.z - (w.x * etaY - w.y * etaX),
          );
        }
        return { dx, w };
      },
      x0: Array.from({ length: 3 * variations.length }, (): number => 0),
      q0: props.q0,
      start: props.start,
      end: props.end,
      h: props.h,
      tolerance,
      partition: props.partition,
      rotationDefect:
        props.momentumTolerance === undefined
          ? undefined
          : prepareAirborneMomentumDefect(
              history,
              momentum,
              props.momentumTolerance,
            ),
  });
  const value = prepareAirborneRotationFlight(trajectory.value, variations.length);
  if (trajectory.success) return { success: true, value };
  return {
    success: false,
    value,
    errors: trajectory.errors.map(airborneMomentumDefectPrepareFailure(
      history, momentum, props.momentumTolerance,
    )),
  };
}
