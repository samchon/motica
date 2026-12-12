import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion as Quaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 as Vector } from "../../math/AutoMovieEngineVector3";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { AutoMovieEnginePhysicalProp } from "../../physics/AutoMovieEnginePhysicalProp";
import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";

/** Prepare the rim precession and loss of support of an Euler disc. */
export function preparePhysicalPropSpinDown(
  props: AutoMovieEnginePhysicalProp.ISpinDown,
):
  | IAutoMovieResult.ISuccess<AutoMovieEnginePhysicalProp.ISpinDownPlan, never>
  | IKernelRefusal<AutoMovieEnginePhysicalProp.RefusalKind> {
  const { radius, thickness, mass, tilt, start, surface } = props;
  const viscosity: number = props.viscosity ?? 1.81e-5;
  if (radius <= 0)
    return refuseKernel("size", "radius", radius, "give a positive radius");
  if (thickness <= 0)
    return refuseKernel("size", "thickness", thickness, "give a positive thickness");
  if (mass <= 0)
    return refuseKernel("size", "mass", mass, "give a positive mass");
  if (viscosity < 0)
    return refuseKernel("size", "viscosity", viscosity, "give a nonnegative viscosity", {
      minimum: 0,
      unit: "Pa s",
    });
  if (tilt < 0 || tilt >= 90)
    return refuseKernel("tilt", "tilt", tilt, "use an angle from zero up to 90 degrees, exclusive");
  const normal: IAutoMovieVector3 = Vector.normalize(surface.normal);
  if (normal.y <= 0 || normal.x !== 0 || normal.z !== 0)
    return refuseKernel("surface", "surface.normal", normal.y, "use a level, upward support");
  const gap: number = props.point.y - surface.point.y;
  const tolerance: number = FILM_REFINEMENT;
  if (Math.abs(gap) > tolerance)
    return refuseKernel("apart", "point", gap, "place the spin point on the support plane", {
      minimum: -tolerance,
      maximum: tolerance,
      unit: "m",
    });

  // Moffatt (2000), Nature 404:833–834, equations (1), (4), and (5).
  const gravity: number = STANDARD_GRAVITY;
  const half: number = thickness / 2;
  const alpha0: number = tilt * Quaternion.DEG2RAD;
  const dissipation: number = (2 * Math.PI * viscosity * radius) / mass;
  const singularity: number =
    dissipation === 0 ? Infinity : alpha0 ** 3 / dissipation;
  const unsupported: number =
    ((2 * radius) / (9 * gravity)) ** (3 / 5) * dissipation ** (1 / 5);
  const duration: number =
    tilt === 0 ? 0 : Math.max(0, singularity - unsupported);
  const flat: number = start + duration;
  const omega0: number =
    tilt === 0 ? 0 : Math.sqrt((4 * gravity) / (radius * alpha0));
  const yaw: (degrees: number) => IAutoMovieQuaternion =
    Quaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const pitch: (degrees: number) => IAutoMovieQuaternion =
    Quaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 });
  const point: IAutoMovieVector3 = {
    x: props.point.x,
    y: surface.point.y,
    z: props.point.z,
  };
  // The axial counter-rotation is Ω cos α. Pre-integrate the cosine series
  // against Ω ~ (t₀ - t)^(-1/6) and α ~ (t₀ - t)^(1/3). Terms beyond order
  // 16 change the integrand by less than 6e-13 for α below π/2.
  const corrections: number[] = [];
  let coefficient: number = 1;
  for (let order: number = 1; order <= 8; order++) {
    coefficient *= -(alpha0 ** 2) / ((2 * order - 1) * 2 * order);
    corrections.push(-coefficient);
  }
  function axialCorrection(elapsed: number): number {
    if (elapsed === 0) return 0;
    if (singularity === Infinity)
      return omega0 * elapsed * (1 - Math.cos(alpha0));
    const log: number = Math.log1p(-elapsed / singularity);
    return omega0 * singularity * corrections.reduce(
      (total: number, term: number, index: number): number => {
        const power: number = (9 + 4 * index) / 6;
        return total - term * Math.expm1(power * log) / power;
      }, 0,
    );
  }
  function hold(height: number, rotation: IAutoMovieQuaternion): IAutoMovieMotionFrameSample {
    return {
      transform: {
        position: { x: point.x, y: point.y + height, z: point.z },
        rotation,
      },
      velocity: { x: 0, y: 0, z: 0 },
      acceleration: { x: 0, y: 0, z: 0 },
      angularVelocity: { x: 0, y: 0, z: 0 },
    };
  }
  const initialHeight: number = radius * Math.sin(alpha0) + half * Math.cos(alpha0);
  const initialRotation: IAutoMovieQuaternion = pitch(tilt);
  const restingRotation: IAutoMovieQuaternion =
    flat === Infinity
      ? Quaternion.identity()
      : yaw(axialCorrection(duration) / Quaternion.DEG2RAD);
  return {
    success: true,
    value: {
      start,
      end: flat,
      flat,
      instants: flat === Infinity ? [] : [{ time: flat, label: "flat" }],
      rate: (t: number): number =>
        t < start || t >= flat
          ? 0
          : (omega0 * (1 - (t - start) / singularity) ** (-1 / 6)) / (2 * Math.PI),
      at: (t: number): IAutoMovieMotionFrameSample => {
        if (t < start) return hold(initialHeight, { ...initialRotation });
        if (t >= flat) return hold(half, { ...restingRotation });
        const elapsed: number = t - start;
        const consumed: number = elapsed / singularity;
        const remaining: number = 1 - consumed;
        const alpha: number = alpha0 * Math.cbrt(remaining);
        const rate: number = omega0 * remaining ** (-1 / 6);
        // Integrate the contact phase without subtracting nearly equal powers.
        const phase: number =
          consumed === 0
            ? omega0 * elapsed
            : (-6 * omega0 * singularity * Math.expm1((5 / 6) * Math.log1p(-consumed))) / 5;
        const yawed: IAutoMovieQuaternion = yaw(phase / Quaternion.DEG2RAD);
        const rotation: IAutoMovieQuaternion = Quaternion.multiply(
          Quaternion.multiply(yawed, pitch(alpha / Quaternion.DEG2RAD)),
          yaw((axialCorrection(elapsed) - phase) / Quaternion.DEG2RAD),
        );
        const sine: number = Math.sin(alpha);
        const cosine: number = Math.cos(alpha);
        const alphaRate: number = -dissipation / (3 * alpha ** 2);
        const alphaAcceleration: number = (-2 * alphaRate ** 2) / alpha;
        const height: number = radius * sine + half * cosine;
        const slope: number = radius * cosine - half * sine;
        const nx: number = -sine * Math.cos(phase);
        const nz: number = sine * Math.sin(phase);
        return {
          transform: { position: { x: point.x, y: point.y + height, z: point.z }, rotation },
          velocity: { x: 0, y: slope * alphaRate, z: 0 },
          acceleration: { x: 0, y: slope * alphaAcceleration - height * alphaRate ** 2, z: 0 },
          angularVelocity: {
            x: -rate * cosine * nx + alphaRate * Math.sin(phase),
            y: rate * sine ** 2,
            z: -rate * cosine * nz + alphaRate * Math.cos(phase),
          },
        };
      },
    },
  };
}
