/**
 * Map a distance field value into the compactly supported field `[0, 1]`:
 * 1 deep inside, 1/2 on the surface, 0 beyond `radius` outside; returns the
 * value and writes its derivative to `slope[0]`.
 *
 * Derived: Vaillant et al. 2013, section 4.1, `t_r(x) = -3/16 (x/r)^5 +
 * 5/8 (x/r)^3 - 15/16 (x/r) + 1/2` on `[-r, r]`, whose first derivative
 * vanishes at both ends.
 */
export function compactField(
  distance: number,
  radius: number,
  slope: Float64Array,
): number {
  if (distance <= -radius) {
    slope[0] = 0;
    return 1;
  }
  if (distance >= radius) {
    slope[0] = 0;
    return 0;
  }
  const x: number = distance / radius;
  const x2: number = x * x;
  slope[0] = ((-15 / 16) * x2 * x2 + (15 / 8) * x2 - 15 / 16) / radius;
  return (-3 / 16) * x2 * x2 * x + (5 / 8) * x2 * x - (15 / 16) * x + 1 / 2;
}
