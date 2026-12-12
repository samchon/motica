/**
 * The width, seconds, to which the period's crossing and the ramp's length
 * are closed: a nanosecond, far under a film frame. The cruise's speed and
 * step searches close to the same share of the asked speed and longest step.
 */
export const WALK_PACE_SETTLED: number = 1e-9;
