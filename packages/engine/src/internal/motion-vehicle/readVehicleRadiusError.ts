import type { AutoMovieEngineMotionVehicle } from "../../motion/AutoMovieEngineMotionVehicle";

/** Explain why the trajectory has no turn centre on the rear axle. */
export function readVehicleRadiusError(
  rear: number,
  curvature: number,
): AutoMovieEngineMotionVehicle.IRadiusError {
  return {
    domain: "constraint",
    kind: "range",
    severity: "error",
    cause: "radius",
    path: "$input.curvature",
    value: curvature,
    expected: "A turn radius at least as large as the rear axle offset.",
    reason: `the trajectory radius ${1 / Math.abs(curvature)} m is shorter than the ${rear} m from the trajectory point to the rear axle`,
    fix: "Widen the bend so its turn centre can lie on the rear axle.",
    feasible: {
      kind: "range",
      minimum: -1 / rear,
      maximum: 1 / rear,
      unit: "1/m",
    },
  };
}
