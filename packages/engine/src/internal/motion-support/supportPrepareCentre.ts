import type { IAutoMovieMotionSupport } from "@automovie/interface";

/**
 * Prepare the total mass of point masses and its centre: the mass-weighted
 * mean of their centres.
 */
export function supportPrepareCentre(): (
  masses: readonly IAutoMovieMotionSupport.IMass[],
) => IAutoMovieMotionSupport.IResult<IAutoMovieMotionSupport.IMass> {
  return (
    masses: readonly IAutoMovieMotionSupport.IMass[],
  ): IAutoMovieMotionSupport.IResult<IAutoMovieMotionSupport.IMass> => {
    let mass: number = 0;
    let x: number = 0;
    let y: number = 0;
    let z: number = 0;
    for (const point of masses) {
      mass += point.mass;
      x += point.mass * point.centre.x;
      y += point.mass * point.centre.y;
      z += point.mass * point.centre.z;
    }
    if (mass <= 0)
      return {
        success: false,
        value: null,
        errors: [{
          domain: "constraint", kind: "range", severity: "error",
          path: "$input", value: mass, expected: "positive total mass in kilograms",
          reason: "no mass carries the centre", fix: "give the system a positive total mass",
        }],
      };
    return {
      success: true,
      value: { mass, centre: { x: x / mass, y: y / mass, z: z / mass } },
    };
  };
}
