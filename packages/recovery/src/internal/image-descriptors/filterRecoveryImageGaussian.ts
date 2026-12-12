/**
 * Filter a borrowed finite row-major grayscale raster with sigma in pixels.
 *
 * The kernels are separable sampled Gaussians, truncated at four sigma with
 * half-sample reflection at the edges, as `scipy.ndimage.gaussian_filter`
 * documents. A first derivative uses the Gaussian's own derivative, not a
 * finite difference of a blur.
 *
 * @param source The raster; it is only read.
 * @param width The raster's width in pixels.
 * @param height The raster's height in pixels.
 * @param sigma The Gaussian's standard deviation in pixels.
 * @param derivative The axis to differentiate along, or `none`.
 * @returns A new filtered raster of the same size.
 * @see https://docs.scipy.org/doc/scipy/reference/generated/scipy.ndimage.gaussian_filter.html
 */
export function filterRecoveryImageGaussian(
  source: Float64Array,
  width: number,
  height: number,
  sigma: number,
  derivative: "none" | "x" | "y" = "none",
): Float64Array {
  const radius: number = Math.round(4 * sigma);
  const gaussian: Float64Array = new Float64Array(2 * radius + 1);
  let total: number = 0;
  for (let offset: number = -radius; offset <= radius; offset++) {
    const value: number = Math.exp(-0.5 * (offset / sigma) ** 2);
    gaussian[offset + radius] = value;
    total += value;
  }
  for (let at: number = 0; at < gaussian.length; at++) gaussian[at] /= total;
  const differentiated: Float64Array =
    derivative === "none"
      ? gaussian
      : gaussian.map(
          (weight: number, at: number): number =>
            weight * ((at - radius) / (sigma * sigma)),
        );
  const verticalWeights: Float64Array =
    derivative === "y" ? differentiated : gaussian;
  const horizontalWeights: Float64Array =
    derivative === "x" ? differentiated : gaussian;
  function reflected(at: number, length: number): number {
    const period: number = 2 * length;
    const wrapped: number = ((at % period) + period) % period;
    return wrapped < length ? wrapped : period - wrapped - 1;
  }
  // Apply vertical then horizontal, matching the numerical observation chart.
  const intermediate: Float64Array = new Float64Array(source.length);
  const result: Float64Array = new Float64Array(source.length);
  for (let y: number = 0; y < height; y++) {
    for (let x: number = 0; x < width; x++) {
      let value: number = 0;
      for (let offset: number = -radius; offset <= radius; offset++) {
        value +=
          source[reflected(y + offset, height) * width + x]! *
          verticalWeights[offset + radius]!;
      }
      intermediate[y * width + x] = value;
    }
  }
  for (let y: number = 0; y < height; y++) {
    for (let x: number = 0; x < width; x++) {
      let value: number = 0;
      for (let offset: number = -radius; offset <= radius; offset++) {
        value +=
          intermediate[y * width + reflected(x + offset, width)]! *
          horizontalWeights[offset + radius]!;
      }
      result[y * width + x] = value;
    }
  }
  return result;
}
