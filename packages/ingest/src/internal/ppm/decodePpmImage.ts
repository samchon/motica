import type {
  IAutoMoviePpmImageDecodeOptions,
  IAutoMovieRgb8Image,
} from "@automovie/interface";

/**
 * Decode one raw P6 RGB8 image under an explicitly supplied transfer
 * convention.
 *
 * The subset admits maxval 255, comments before numeric header tokens and
 * exactly one whitespace byte between maxval and raster. It refuses P3, 16-bit
 * samples, image sequences and trailing bytes. A raster byte that happens to be
 * whitespace or `#` is pixel data and is never skipped. Netpbm normally
 * specifies BT.709, and sRGB is its documented common variation; the decoder
 * keeps the samples as stored and converts no colour.
 *
 * @param bytes The complete file; it is only read.
 * @param options The positive header and pixel budgets and the transfer the
 *   image is declared under.
 * @returns A new RGB8 raster under the declared transfer.
 * @throws For a nonpositive budget, a header or raster outside the subset, or
 *   dimensions beyond `maxPixels`.
 * @see https://netpbm.sourceforge.net/doc/ppm.html
 */
export function decodePpmImage(
  bytes: Uint8Array,
  options: IAutoMoviePpmImageDecodeOptions,
): IAutoMovieRgb8Image {
  if (options.maxPixels <= 0 || options.maxHeaderBytes <= 0)
    throw new Error("PPM decoding requires positive pixel and header budgets");
  function whitespace(byte: number): boolean {
    return byte === 32 || (byte >= 9 && byte <= 13);
  }
  if (bytes[0] !== 80 || bytes[1] !== 54 || !whitespace(bytes[2]))
    throw new Error("Only a raw P6 image is supported");
  let cursor: number = 2;
  function advance(): void {
    if (++cursor > options.maxHeaderBytes || cursor >= bytes.length)
      throw new Error("PPM header is truncated or exceeds maxHeaderBytes");
  }
  function token(): number {
    while (cursor < bytes.length) {
      if (bytes[cursor] === 35) {
        while (bytes[cursor] !== 10 && bytes[cursor] !== 13) advance();
      } else if (!whitespace(bytes[cursor])) break;
      advance();
    }
    let value: number = 0,
      digits: number = 0;
    while (bytes[cursor] >= 48 && bytes[cursor] <= 57) {
      value = value * 10 + bytes[cursor] - 48;
      digits++;
      if (!Number.isSafeInteger(value))
        throw new Error("PPM numeric header exceeds safe integer precision");
      advance();
    }
    if (!digits || !(whitespace(bytes[cursor]) || bytes[cursor] === 35))
      throw new Error("PPM header requires decimal integer tokens");
    return value;
  }
  const width: number = token(),
    height: number = token(),
    maximum: number = token();
  if (maximum !== 255)
    throw new Error("Only maxval 255 RGB8 PPM images are supported");
  if (!whitespace(bytes[cursor]) || cursor + 1 > options.maxHeaderBytes)
    throw new Error(
      "PPM raster needs exactly one whitespace delimiter within the header budget",
    );
  cursor++;
  const pixels: number = width * height;
  if (
    width <= 0 ||
    height <= 0 ||
    !Number.isSafeInteger(pixels) ||
    pixels > options.maxPixels
  )
    throw new Error("PPM dimensions are invalid or exceed maxPixels");
  if (bytes.length - cursor !== 3 * pixels)
    throw new Error(
      "PPM requires exactly one complete RGB8 raster without trailing bytes",
    );
  return {
    width,
    height,
    rgb8: new Uint8Array(bytes.subarray(cursor)),
    transfer: options.transfer,
  };
}
