/**
 * Project the free column of a differential with an immovable edge.
 *
 * Write the differential in a basis along the edge and its perpendicular.
 * The free column lies in an ellipsoid with one semiaxis along the fixed
 * column and a circular cross section. At saturation only a disk remains.
 * See Eberly, Distance from a Point to an Ellipse, an Ellipsoid, or a
 * Hyperellipsoid, section 4, and posed-surface-strain.md for the reduction.
 * https://www.geometrictools.com/Documentation/DistancePointEllipseEllipsoid.pdf#page=21
 */
export function prepareSkinFixedEdge(
  maximum: number,
  x: number,
  y: number,
  z: number,
): (residual: Float64Array, u: number, v: number, w: number) => number {
  const square: number = x * x + y * y + z * z;
  const inverse: number = square ? 1 / square : 0;
  const b: number = maximum * maximum;
  const a: number = Math.max(0, b - square);
  return (residual: Float64Array, u: number, v: number, w: number): number => {
    const share: number = (u * x + v * y + w * z) * inverse;
    const px: number = share * x;
    const py: number = share * y;
    const pz: number = share * z;
    const qx: number = u - px;
    const qy: number = v - py;
    const qz: number = w - pz;
    const perpendicular: number = qx * qx + qy * qy + qz * qz;
    let axial: number;
    let radial: number;
    if (a === 0) {
      axial = 1;
      radial = perpendicular <= b ? 0 : 1 - maximum / Math.sqrt(perpendicular);
    } else {
      const parallel: number = px * px + py * py + pz * pz;
      if (parallel / a + perpendicular / b <= 1) return 0;
      const ap: number = a * parallel;
      const bq: number = b * perpendicular;
      let low: number = 0;
      let high: number = Math.sqrt(ap + bq);
      for (;;) {
        const lambda: number = (low + high) / 2;
        if (lambda === low || lambda === high) break;
        if (ap / (a + lambda) ** 2 + bq / (b + lambda) ** 2 > 1)
          low = lambda;
        else high = lambda;
      }
      axial = high / (a + high);
      radial = high / (b + high);
    }
    const dx: number = axial * px + radial * qx;
    const dy: number = axial * py + radial * qy;
    const dz: number = axial * pz + radial * qz;
    residual[0] = dx;
    residual[1] = dy;
    residual[2] = dz;
    return dx * dx + dy * dy + dz * dz;
  };
}
