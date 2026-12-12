import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionOrbit } from "../../motion/AutoMovieEngineMotionOrbit";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { DEG2RAD } from "../rotation/quaternion/DEG2RAD";
import type { IOrbitalPerifocal } from "./IOrbitalPerifocal";
import { copyOrbitalFrame } from "./copyOrbitalFrame";
import { holdOrbitalFrame } from "./holdOrbitalFrame";
import { prepareMeanOrbitalAnomaly } from "./prepareMeanOrbitalAnomaly";
import { prepareOrbitalPerifocal } from "./prepareOrbitalPerifocal";
import { prepareOrbitalState } from "./prepareOrbitalState";
import { prepareTrueOrbitalAnomaly } from "./prepareTrueOrbitalAnomaly";

/** Bind a two-body conic to a film epoch and prepare its world state and apsis times. */

export function prepareKeplerOrbit(
  orbit: AutoMovieEngineMotionOrbit.IOrbit,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionOrbit.IOrbitPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionOrbit.RefusalKind> {
  const shape: AutoMovieEngineMotionOrbit.IElements = orbit.elements;
  const mu: number = orbit.mu;
  const epoch: number = orbit.epoch;
  const ecc: number = shape.eccentricity;
  if (ecc < 0 || ecc === 1)
    return refuseKernel(
      "eccentricity",
      "elements.eccentricity",
      ecc,
      "use an eccentricity from 0 other than 1",
      { minimum: 0, unit: "" },
    );
  const a: number = shape.semiMajor;
  if (ecc < 1 ? a <= 0 : a >= 0)
    return refuseKernel(
      "semiMajor",
      "elements.semiMajor",
      a,
      ecc < 1
        ? "give an ellipse a positive semi-major axis"
        : "give a hyperbola a negative semi-major axis",
      ecc < 1 ? { minimum: 0, unit: "m" } : { maximum: 0, unit: "m" },
    );
  const nu0: number = shape.anomaly * DEG2RAD;
  const asymptote: number = ecc > 1 ? Math.acos(-1 / ecc) : Math.PI;
  if (ecc > 1 && !(Math.abs(nu0) < asymptote))
    return refuseKernel(
      "eccentricity",
      "elements.anomaly",
      shape.anomaly,
      "give a true anomaly strictly within the hyperbola's asymptotes",
      {
        minimum: -asymptote / DEG2RAD,
        maximum: asymptote / DEG2RAD,
        unit: "°",
      },
    );
  const p: number = a * (1 - ecc) * (1 + ecc);
  const axes: IOrbitalPerifocal = prepareOrbitalPerifocal(
    shape.inclination * DEG2RAD,
    shape.node * DEG2RAD,
    shape.periapsis * DEG2RAD,
  );
  const motion: number = Math.sqrt(mu / Math.abs(a) ** 3);
  const mean0: number = prepareMeanOrbitalAnomaly(ecc)(nu0);
  const period: number = ecc < 1 ? (2 * Math.PI) / motion : Infinity;
  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] = [];
  if (ecc < 1) {
    instants.push(
      {
        time:
          epoch +
          AutoMovieEngineMath.positiveModulo(-mean0, 2 * Math.PI) / motion,
        label: "periapsis1",
      },
      {
        time:
          epoch +
          AutoMovieEngineMath.positiveModulo(Math.PI - mean0, 2 * Math.PI) /
            motion,
        label: "apoapsis1",
      },
    );
    instants.sort(
      (
        x: IAutoMovieMotionTrajectory.IPlanInstant,
        y: IAutoMovieMotionTrajectory.IPlanInstant,
      ): number => x.time - y.time,
    );
  } else if (mean0 <= 0)
    instants.push({ time: epoch - mean0 / motion, label: "periapsis1" });
  const trueAnomaly: (mean: number) => number =
    ecc === 0 ? (mean: number): number => mean : prepareTrueOrbitalAnomaly(ecc);
  const localTime: (t: number) => number =
    ecc < 1
      ? (t: number): number => (t - epoch) % period
      : (t: number): number => t - epoch;
  const stateAt: (nu: number) => AutoMovieEngineMotionOrbit.IState = prepareOrbitalState(
    mu,
    p,
    ecc,
    axes,
  );
  const turning: number = mu * Math.sqrt(mu * p);
  const start: IAutoMovieMotionFrameSample = frame(stateAt(nu0));
  function frame(state: AutoMovieEngineMotionOrbit.IState): IAutoMovieMotionFrameSample {
    const distance: number = AutoMovieEngineVector3.length(state.position);
    const speed: number = AutoMovieEngineVector3.length(state.velocity);
    const ahead: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      state.velocity,
      1 / speed,
    );
    const rotation: IAutoMovieQuaternion =
      AutoMovieEngineMath.quaternionFromBasis(
        AutoMovieEngineVector3.cross(axes.normal, ahead),
        axes.normal,
        ahead,
      );
    // The velocity turns about the orbit's normal at |v × a| / |v|², and
    // v × a = mu h / r³ with |h| = sqrt(mu p).
    return {
      transform: { position: state.position, rotation },
      velocity: state.velocity,
      angularVelocity: AutoMovieEngineVector3.scale(
        axes.normal,
        turning / (distance ** 3 * speed ** 2),
      ),
      acceleration: AutoMovieEngineVector3.scale(
        state.position,
        -mu / distance ** 3,
      ),
    };
  }
  function at(t: number): IAutoMovieMotionFrameSample {
    if (t < epoch)
      return holdOrbitalFrame(start.transform.position, start.transform.rotation);
    if (t === epoch) return copyOrbitalFrame(start);
    return frame(stateAt(trueAnomaly(mean0 + motion * localTime(t))));
  }
  return {
    success: true,
    value: {
      start: epoch,
      end: Infinity,
      instants,
      at,
      period,
      periapsis: p / (1 + ecc),
      apoapsis: ecc < 1 ? p / (1 - ecc) : Infinity,
    },
  };
}
