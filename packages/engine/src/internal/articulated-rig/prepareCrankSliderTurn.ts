import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

/*
 * A crank-slider's crank, radians past its dead centre, from its slider, on
 * the half turn from the farthest place to the nearest. The crank pin is where
 * the crank's circle about the axis meets the rod's circle about the slider's
 * pin S = (x, e): with d = |S| and α its angle,
 * cos(φ − α) = (r² + d² − l²) / (2 r d), and that half turn takes φ − α in
 * [0, π].
 */
export function prepareCrankSliderTurn(
  r: number,
  l: number,
  e: number,
  path: string = "$input.slider",
): (slider: number) => IAutoMovieResult<number, IAutoMovieConstraintError, null> {
  const far: number = Math.sqrt((l + r) * (l + r) - e * e);
  const near: number = Math.sqrt((l - r) * (l - r) - e * e) - far;
  const dead: number = Math.asin(e / (l + r));
  return (slider: number): IAutoMovieResult<number, IAutoMovieConstraintError, null> => {
    const x: number = slider + far;
    const d: number = Math.hypot(x, e);
    const cosine: number = (r * r + d * d - l * l) / (2 * r * d);
    // The rod constraint selects one root, as in MuJoCo da8449a's
    // engine_core_smooth.c slider-crank transmission. The positive root keeps
    // the pin ahead of the axis. Its distance d also fits the reflected pin.
    // Allow a few units of roundoff at the dead centres' cosine of ±1.
    if (x <= 0 || Math.abs(cosine) - 1 > 8 * Number.EPSILON)
      return {
        success: false,
        value: null,
        errors: [{
          domain: "constraint", kind: "range", severity: "error", path,
          value: slider,
          expected: "A slider position on the forward half turn.",
          feasible: { kind: "range", minimum: near, maximum: 0, unit: "m" },
          reason: `Crank-slider value ${slider} lies outside its stroke [${near}, 0]`,
          fix: "Keep the slider within the crank stroke.",
        }],
      };
    return {
      success: true,
      value: Math.atan2(e, x) + Math.acos(Math.min(1, Math.max(-1, cosine))) - dead,
    };
  };
}
