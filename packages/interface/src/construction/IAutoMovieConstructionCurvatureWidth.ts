/**
 * A chord from a join's curve to one rail as a share of the tighter radius the
 * rail turns on: `share / max(|k|, kappa_g)`, `k` the normal curvature of the
 * rail's surface in the direction square to the curve in its tangent plane at
 * the traced point and, where the rail offsets square to the curve (the host's
 * always, the part's unless the curve uses the part's phase), `kappa_g` the
 * curve's geodesic curvature in that surface, positive where the curve turns
 * toward the rail; capped at `cap` and, where `end` is given, at that share of
 * the station distance from the traced point to the rail surface's nearer end.
 *
 * A square offset of the curve at distance `d` moves along it at `1 - kappa_g
 * d` times the curve's speed, so past `1 / kappa_g` it runs backward and folds
 * the blend however gentle the surface is across the curve: a contact that
 * rounds a tight corner of the part narrows its rail there.
 *
 * A rail placed farther round a surface than its radius of curvature in that
 * direction turns past the surface's side and folds the blend, at any scale. A
 * share below one keeps every rail inside that radius wherever the curve runs:
 * a small part's own tight curvature (a lip's or a lid's long-axis end) narrows
 * its rail there and lets it widen where the part is flat. The cap bounds the
 * chord where the surface is flat across the curve (`k` near zero). The engine
 * evaluates the law at every traced point and reads it between them by the
 * periodic cubic B-spline through those values, C2 round the loop.
 *
 * A surface that ends near the curve (a dome closing on its pole, a short part)
 * leaves its rail no room past that end however gentle its curvature: `end`
 * bounds the chord by a share of the station distance to the nearer end, so the
 * rail stays on the surface as it approaches a pole.
 *
 * `caps` states a cap that varies round the loop, as a blend is wide over a
 * knuckle and narrow in a web: the caps at the curve parameters `2 pi j / m`,
 * joined by the periodic cubic spline, in place of `cap`. The share of the
 * radius still bounds every chord, so one table serves surfaces whose crossing
 * moves with the person or the pose.
 *
 * Engine admission: `share` inside `(0, 1)`; `cap` positive; `caps`, when given,
 * at least 4 positive values; `end`, when given, inside `(0, 1)`.
 */
export interface IAutoMovieConstructionCurvatureWidth {
  /** Discriminator. */
  type: "curvature";

  /**
   * The chord's share of the radius of curvature across the curve, inside `(0,
   * 1)`.
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  share: number;

  /**
   * The largest chord, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  cap: number;

  /**
   * The caps round the loop, metres, positive, at the curve parameters `2 pi j
   * / m`, `m >= 4`, joined by the periodic cubic spline; given, `cap` is not
   * read.
   */
  caps?: number[];

  /**
   * Where the caps are read: at the curve's own parameter (`curve`, the
   * default) or at the part's phase where the curve stands (`phase`). A table
   * that belongs to the part, wide over its back and narrow on its sides, stays
   * on the part under any parameter of the curve.
   */
  clock?: "curve" | "phase";

  /**
   * The chord's share of the station distance from the traced point to the rail
   * surface's nearer end, inside `(0, 1)`; null for no end bound.
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  end: number | null;
}
