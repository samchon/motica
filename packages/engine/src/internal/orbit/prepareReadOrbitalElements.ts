import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionOrbit } from "../../motion/AutoMovieEngineMotionOrbit";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { DEG2RAD } from "../rotation/quaternion/DEG2RAD";
import type { IOrbitalElements } from "./IOrbitalElements";
import { prepareOrbitalElements } from "./prepareOrbitalElements";

/** Prepare the public orbital elements reader and refusal at the parabolic limit. */

export function prepareReadOrbitalElements(
  mu: number,
): (
  state: AutoMovieEngineMotionOrbit.IState,
) =>
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionOrbit.IElements, never>
  | IKernelRefusal<AutoMovieEngineMotionOrbit.RefusalKind> {
  const read: (
    position: IAutoMovieVector3,
    velocity: IAutoMovieVector3,
  ) => IOrbitalElements = prepareOrbitalElements(mu);
  return (
    state: AutoMovieEngineMotionOrbit.IState,
  ):
    | IAutoMovieResult.ISuccess<AutoMovieEngineMotionOrbit.IElements, never>
    | IKernelRefusal<AutoMovieEngineMotionOrbit.RefusalKind> => {
    const coe: IOrbitalElements = read(state.position, state.velocity);
    if (Math.abs(coe.ecc - 1) < 1e-8)
      return refuseKernel(
        "parabolic",
        "velocity",
        coe.ecc,
        "change the speed so the orbit is an ellipse or a hyperbola",
      );
    return {
      success: true,
      value: {
        semiMajor: coe.p / ((1 - coe.ecc) * (1 + coe.ecc)),
        eccentricity: coe.ecc,
        inclination: coe.inc / DEG2RAD,
        node: coe.raan / DEG2RAD,
        periapsis: coe.argp / DEG2RAD,
        anomaly: coe.nu / DEG2RAD,
      },
    };
  };
}
