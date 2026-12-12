/**
 * Native sample rectangle of the delivery raster, origin at the bottom left.
 */
export interface ICameraOcclusionRegion {
  /**
   * Left edge in native samples.
   */
  x: number;

  /**
   * Bottom edge in native samples.
   */
  y: number;

  /**
   * Width in native samples.
   */
  width: number;

  /**
   * Height in native samples.
   */
  height: number;
}
