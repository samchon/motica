import type { IAutoMovieViewConic } from "@automovie/interface";

/** Refusal of a total reader where `read` has no reading. */
export function unread(curve: IAutoMovieViewConic.ICurve, phi: number): string {
  return curve.failure !== null
      ? `View conic failed (${curve.failure}) and has no radius at phase ${phi}`
      : `View conic has no admitted ray at phase ${phi}`;
}
