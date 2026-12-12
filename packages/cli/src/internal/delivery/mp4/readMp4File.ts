import type { Stats } from "node:fs";
import * as fs from "node:fs/promises";

import type { IMp4Box } from "./IMp4Box";
import type { IMp4File } from "./IMp4File";
import { readMp4BoxHeader } from "./readMp4BoxHeader";

/**
 * Read the payloads of the top-level `ftyp` and `moov` boxes by walking the
 * box headers, never the media data. The `readMp4*` readers then read
 * ISO/IEC 14496-12 (ISO base media) child boxes and their fields inside the
 * movie box's bytes.
 *
 * Every reader refuses, by throwing an `Error` that names the box, a header
 * that overruns its parent, a field past its box's end and, where one box is
 * required, its absence or repetition. Offsets are bytes within the buffer the
 * caller holds; nothing reads the media data.
 *
 * @param path The MP4 file.
 * @returns Each payload, or `undefined` when that box is absent.
 * @see https://www.iso.org/standard/85596.html
 */
export async function readMp4File(path: string): Promise<IMp4File> {
  const handle: fs.FileHandle = await fs.open(path, "r");
  try {
    const { size }: Stats = await handle.stat();
    const header: Buffer = Buffer.alloc(16);
    const found: IMp4File = { fileType: undefined, movie: undefined };
    for (let offset: number = 0; offset + 8 <= size; ) {
      const available: number = Math.min(16, size - offset);
      await readExactly(handle, header, available, offset);
      const box: IMp4Box = readMp4BoxHeader(
        header.subarray(0, available),
        size - offset,
      );
      if (box.type === "ftyp" || box.type === "moov") {
        const length: number = box.end - box.start;
        if (length > MAXIMUM_BOX)
          throw new Error("the " + box.type + " box exceeds 64 MiB");
        const payload: Buffer = Buffer.alloc(length);
        await readExactly(handle, payload, length, offset + box.start);
        if (box.type === "ftyp") found.fileType = payload;
        else found.movie = payload;
      }
      offset += box.end;
    }
    return found;
  } finally {
    await handle.close();
  }
}

/**
 * Largest top-level box read into memory; a sample table beyond it is
 * refused.
 */
const MAXIMUM_BOX: number = 64 * 1024 * 1024;

/**
 * Fill the buffer from a file position, refusing a short file.
 */
async function readExactly(
  handle: fs.FileHandle,
  buffer: Buffer,
  length: number,
  position: number,
): Promise<void> {
  for (let filled: number = 0; filled < length; ) {
    const { bytesRead }: fs.FileReadResult<Buffer> = await handle.read(
      buffer,
      filled,
      length - filled,
      position + filled,
    );
    if (bytesRead === 0) throw new Error("the file ended inside a box");
    filled += bytesRead;
  }
}
