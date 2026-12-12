import type { IAutoMovieMotionHumanKickBall } from "@automovie/interface";

/**
 * The instep kicks' authored phases, seconds: a 0.35 s backswing, a 0.15 s
 * follow-through and a 0.45 s return, as the `ball-kick` capture case plays
 * them. `kickBall` times only the 0.1 s swing to the contact from a
 * measurement and takes these three from its author, so they are a staging
 * choice, not a measurement.
 */
export const INSTEP_KICK: Pick<
  IAutoMovieMotionHumanKickBall.IParams,
  "backswing" | "followThrough" | "recovery"
> = {
  backswing: 0.35,
  followThrough: 0.15,
  recovery: 0.45,
};
