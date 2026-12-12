import { formatCount } from "../text/formatCount";
import type { ITrueTypeBytes } from "./ITrueTypeBytes";
import { readTrueTypeInt16 } from "./readTrueTypeInt16";
import { readTrueTypeUint16 } from "./readTrueTypeUint16";
import { readTrueTypeUint32 } from "./readTrueTypeUint32";
import { requireTrueTypeSpan } from "./requireTrueTypeSpan";
import { sliceTrueTypeBytes } from "./sliceTrueTypeBytes";

/**
 * Reads Unicode `cmap` entries in code-point order (ISO/IEC 14496-22 §5.2.1).
 *
 * Prefers format 12 over 4. Omits glyph zero and U+FFFF. Throws for a missing
 * supported subtable, invalid code points, out-of-range glyph indices or
 * out-of-bounds fields.
 */
export function readTrueTypeCharacterMap(
  reader: ITrueTypeBytes,
  glyphCount: number,
): Map<number, number> {
  const count: number = readTrueTypeUint16(reader, 2, "cmap header");
  requireTrueTypeSpan(reader, 4, count * 8, "cmap encoding records");
  let format4: number | null = null;
  let format12: number | null = null;
  for (let index: number = 0; index < count; ++index) {
    const record: number = 4 + index * 8;
    const platform: number = readTrueTypeUint16(
      reader,
      record,
      "cmap encoding record",
    );
    const encoding: number = readTrueTypeUint16(
      reader,
      record + 2,
      "cmap encoding record",
    );
    const unicode: boolean =
      platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!unicode) continue;
    const subtable: number = readTrueTypeUint32(
      reader,
      record + 4,
      "cmap encoding record",
    );
    const format: number = readTrueTypeUint16(
      reader,
      subtable,
      "cmap subtable",
    );
    if (format === 12 && format12 === null) format12 = subtable;
    else if (format === 4 && format4 === null) format4 = subtable;
  }

  const map: Map<number, number> = new Map();
  function assign(codePoint: number, glyph: number): void {
    if (glyph === 0 || codePoint === 0xffff) return;
    if (glyph >= glyphCount)
      throw new Error(
        `TrueType cmap maps U+${codePoint.toString(16).toUpperCase().padStart(4, "0")} to glyph ${glyph}, past the font's ${formatCount(glyphCount, "glyph")}`,
      );
    if (codePoint > 0x10ffff)
      throw new Error(
        `TrueType cmap maps code point ${codePoint}, past U+10FFFF`,
      );
    map.set(codePoint, glyph);
  }

  if (format12 !== null) {
    const table: ITrueTypeBytes = sliceTrueTypeBytes(
      reader,
      format12,
      readTrueTypeUint32(reader, format12 + 4, "cmap format 12 length"),
      "cmap format 12",
    );
    const groups: number = readTrueTypeUint32(
      table,
      12,
      "cmap format 12 header",
    );
    requireTrueTypeSpan(table, 16, groups * 12, "cmap format 12 groups");
    for (let group: number = 0; group < groups; ++group) {
      const at: number = 16 + group * 12;
      const first: number = readTrueTypeUint32(
        table,
        at,
        "cmap format 12 group",
      );
      const last: number = readTrueTypeUint32(
        table,
        at + 4,
        "cmap format 12 group",
      );
      const glyph: number = readTrueTypeUint32(
        table,
        at + 8,
        "cmap format 12 group",
      );
      if (last < first || last > 0x10ffff)
        throw new Error(
          `TrueType cmap format 12 group ${group} spans ${first} to ${last}, not an increasing range within U+10FFFF`,
        );
      for (let codePoint: number = first; codePoint <= last; ++codePoint)
        assign(codePoint, glyph + codePoint - first);
    }
  } else if (format4 !== null) {
    const table: ITrueTypeBytes = sliceTrueTypeBytes(
      reader,
      format4,
      readTrueTypeUint16(reader, format4 + 2, "cmap format 4 length"),
      "cmap format 4",
    );
    const segmentPairs: number = readTrueTypeUint16(
      table,
      6,
      "cmap format 4 header",
    );
    if (segmentPairs === 0 || segmentPairs % 2 !== 0)
      throw new Error(
        "TrueType cmap format 4 segCountX2 must be positive and even.",
      );
    const segments: number = segmentPairs / 2;
    const ends: number = 14;
    const starts: number = ends + segments * 2 + 2;
    const deltas: number = starts + segments * 2;
    const ranges: number = deltas + segments * 2;
    requireTrueTypeSpan(
      table,
      ends,
      segments * 8 + 2,
      "cmap format 4 segment arrays",
    );
    for (let segment: number = 0; segment < segments; ++segment) {
      const end: number = readTrueTypeUint16(
        table,
        ends + segment * 2,
        "cmap format 4",
      );
      const start: number = readTrueTypeUint16(
        table,
        starts + segment * 2,
        "cmap format 4",
      );
      const delta: number = readTrueTypeInt16(
        table,
        deltas + segment * 2,
        "cmap format 4",
      );
      const rangeAt: number = ranges + segment * 2;
      const range: number = readTrueTypeUint16(table, rangeAt, "cmap format 4");
      for (let codePoint: number = start; codePoint <= end; ++codePoint) {
        // idRangeOffset counts bytes from its own slot into glyphIdArray.
        let glyph: number;
        if (range === 0) glyph = (codePoint + delta) & 0xffff;
        else {
          glyph = readTrueTypeUint16(
            table,
            rangeAt + range + 2 * (codePoint - start),
            "cmap format 4 glyph array",
          );
          if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
        }
        assign(codePoint, glyph);
      }
    }
  } else
    throw new Error(
      "TrueType cmap has no Unicode subtable of format 4 or 12 (platform 0, or platform 3 encoding 1 or 10)",
    );
  return new Map(
    [...map.entries()].sort(
      (a: [number, number], b: [number, number]): number => a[0] - b[0],
    ),
  );
}
