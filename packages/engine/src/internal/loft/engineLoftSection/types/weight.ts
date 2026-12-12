import type { IAutoMovieGeometryError, IAutoMovieLoftSectionConnectSpanMixed, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../../../geometry-result/refuseGeometry";
import type { Weight } from "../Weight";

/**
 * Read a mixed span's quintic blend weight at a station.
 *
 * The native law owns the core, and the weight ramps over each taper with zero
 * first and second derivatives at all four joints.
 */
export function weight(
  span: IAutoMovieLoftSectionConnectSpanMixed,
  station: number,
): IAutoMovieResult<Weight, IAutoMovieGeometryError, null> {
  if (span.nativeEnd === "inside") {
    const taper: number | undefined = span.taper;
    if (
      taper === undefined ||
      taper <= 0 ||
      2 * taper > span.to - span.from
    )
      return refuseGeometry(
        "surface",
        "An inside mixed law needs a positive taper of at most half its span.",
        { path: "$input.span.taper", value: taper },
      );
    const low: number = (station - span.from) / taper;
    const high: number = (span.to - station) / taper;
    const u: number = Math.min(1, Math.max(0, Math.min(low, high)));
    if (u >= 1) return { success: true, value: [1, 0, 0, 0] };
    const q: number = u * u * u * (10 - 15 * u + 6 * u * u);
    // The share runs up from the bottom end and down from the top end.
    const sign: number = low <= high ? 1 : -1;
    return { success: true, value: [
      q,
      1 - q,
      (sign * 30 * u * u * (1 - u) * (1 - u)) / taper,
      (60 * u * (1 - u) * (1 - 2 * u)) / taper / taper,
    ] };
  }
  const h: number = span.to - span.from;
  const u: number = (station - span.from) / h;
  const v: number = (span.to - station) / h;
  const small: number = Math.min(u, v);
  const q: number =
    small * small * small * (10 - 15 * small + 6 * small * small);
  const rising: number = u <= 0.5 ? q : 1 - q;
  const falling: number = u <= 0.5 ? 1 - q : q;
  const sign: number = span.nativeEnd === "top" ? 1 : -1;
  return { success: true, value: [
    span.nativeEnd === "top" ? rising : falling,
    span.nativeEnd === "top" ? falling : rising,
    (sign * 30 * u * u * v * v) / h,
    (sign * 60 * u * v * (1 - 2 * u)) / h / h,
  ] };
}
