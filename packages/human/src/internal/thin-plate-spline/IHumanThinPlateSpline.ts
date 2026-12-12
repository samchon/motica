/** A thin-plate spline from one landmark set onto another, in 3D. */
export interface IHumanThinPlateSpline {
  /** Map a source point, writing the image into `out`. */
  map(point: readonly number[], out: number[]): number[];

  /**
   * The matrix of the spline's affine part, row-major 3 by 3: `linear[3 * a +
   * b]` is the derivative of image axis `a` along source axis `b` that the
   * whole landmark set shares, without the kernel's local bending.
   */
  linear: readonly number[];
}
