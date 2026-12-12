/**
 * A rounded end's held sections `(share, reach)`: at each share of the
 * closure, from the end's point, the reach as a share of the nearest held
 * section's.
 *
 * The profile is the quarter ellipse `sqrt(s (2 - s))` of an ellipsoidal end:
 * it leaves the point square to the axis, as `sqrt(2 s)`, and meets the held
 * section level, so an outline through them neither kinks nor overshoots
 * where the end begins (Own: the shares and the ellipsoid).
 */
export const HUMAN_MOUTH_ROUNDED_END: readonly (readonly [number, number])[] = [
  0.1, 0.3, 0.6,
].map((share: number): readonly [number, number] => [
  share,
  Math.sqrt(share * (2 - share)),
]);
