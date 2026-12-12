import type { IAutoMovieRasterImage } from "@automovie/interface";

import type { IEncodeRasterPngOptions } from "./IEncodeRasterPngOptions";
import type { INodeZlib } from "./INodeZlib";
import { SIGNATURE } from "./SIGNATURE";
import { crcPngChunk } from "./crcPngChunk";
import { readNodeZlib } from "./readNodeZlib";

const IEND_CHUNK: readonly number[] = [
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
];

let SCRATCH_PNG_ROWS: Uint8Array<ArrayBuffer> | undefined;

/**
 * Encode a picture as RGB PNG, or straight-alpha RGBA when requested.
 *
 * The default 8-bit RGB PNG drops alpha. With `alpha` the raster's straight
 * alpha becomes the fourth channel of colour type 6, whose colour is not
 * premultiplied (PNG specification, section 3.3), so a transparent render's
 * frame files carry its coverage. Rows use filter type 0 in one RFC 1950 zlib
 * stream: `zlib.deflateSync` at level 1 through
 * `process.getBuiltinModule("node:zlib")` on Node, and
 * `CompressionStream("deflate")` in a page, so the module imports no Node
 * built-in and the encoding is asynchronous.
 *
 * @param raster The picture, top-down 8-bit RGBA.
 * @param options Whether to keep alpha.
 * @returns The PNG file's bytes.
 * @throws For a width or height at or below zero, and for a pixel buffer whose
 *   length is not four bytes per pixel.
 */
export async function encodeRasterPng(
  raster: IAutoMovieRasterImage,
  options?: IEncodeRasterPngOptions,
): Promise<Uint8Array> {
  const { width, height, pixels } = raster;
  if (width <= 0 || height <= 0)
    throw new Error(`A PNG of ${width}x${height} pixels cannot be written`);
  if (pixels.length !== width * height * 4)
    throw new Error("Raster pixels do not match its size");

  // Each row is a filter byte 0 and its RGB triples, or RGBA quadruples.
  const zlib: INodeZlib | undefined = readNodeZlib();
  const alpha: boolean = options?.alpha === true;
  const channels: number = alpha ? 4 : 3;
  const stride: number = width * channels + 1;
  const totalBytes: number = stride * height;
  let rows: Uint8Array<ArrayBuffer>;
  if (zlib !== undefined && totalBytes <= 64 * 1024 * 1024) {
    if (SCRATCH_PNG_ROWS === undefined || SCRATCH_PNG_ROWS.length < totalBytes)
      SCRATCH_PNG_ROWS = new Uint8Array(totalBytes);
    rows = SCRATCH_PNG_ROWS.subarray(0, totalBytes);
  } else {
    rows = new Uint8Array(totalBytes);
  }
  const sourceRowBytes: number = width * 4;
  if (alpha) {
    for (let y: number = 0; y < height; y++) {
      const rowOffset: number = y * stride;
      rows[rowOffset] = 0;
      const sourceOffset: number = y * sourceRowBytes;
      rows.set(
        pixels.subarray(sourceOffset, sourceOffset + sourceRowBytes),
        rowOffset + 1,
      );
    }
  } else {
    for (let y: number = 0; y < height; y++) {
      const rowOffset: number = y * stride;
      rows[rowOffset] = 0;
      let from: number = y * sourceRowBytes;
      const end: number = from + sourceRowBytes;
      let to: number = rowOffset + 1;
      while (from < end) {
        rows[to] = pixels[from]!;
        rows[to + 1] = pixels[from + 1]!;
        rows[to + 2] = pixels[from + 2]!;
        from += 4;
        to += 3;
      }
    }
  }

  const compressed: Uint8Array =
    zlib !== undefined
      ? zlib.deflateSync(rows, { level: 1 })
      : new Uint8Array(
          await new Response(
            new Blob([rows])
              .stream()
              .pipeThrough(new CompressionStream("deflate")),
          ).arrayBuffer(),
        );

  // Assemble signature, IHDR (25 bytes), IDAT (12 + data) and IEND (12 bytes) in one buffer.
  const idatLength: number = compressed.length;
  const idatCrcOffset: number = 41 + idatLength;
  const file: Uint8Array = new Uint8Array(57 + idatLength);
  const view: DataView = new DataView(file.buffer);
  file.set(SIGNATURE, 0);

  // IHDR: size, bit depth 8, colour type 2 (RGB) or 6 (RGBA), deflate, filter method 0, no interlace.
  view.setUint32(8, 13);
  file[12] = 0x49;
  file[13] = 0x48;
  file[14] = 0x44;
  file[15] = 0x52;
  view.setUint32(16, width);
  view.setUint32(20, height);
  file[24] = 8;
  file[25] = alpha ? 6 : 2;
  file[26] = 0;
  file[27] = 0;
  file[28] = 0;
  view.setUint32(29, crcPngChunk(file.subarray(12, 29)));

  // IDAT: single zlib stream written directly into the output buffer.
  view.setUint32(33, idatLength);
  file[37] = 0x49;
  file[38] = 0x44;
  file[39] = 0x41;
  file[40] = 0x54;
  file.set(compressed, 41);
  view.setUint32(idatCrcOffset, crcPngChunk(file.subarray(37, idatCrcOffset)));

  // IEND.
  file.set(IEND_CHUNK, idatCrcOffset + 4);
  return file;
}
