import type { IAutoMovieFontGlyph } from "./IAutoMovieFontGlyph";
import type { IAutoMovieFontKerning } from "./IAutoMovieFontKerning";

/**
 * A TrueType font decoded into outlines, metrics and names, all in font units.
 *
 * `ingest` decodes the bytes (ISO/IEC 14496-22); `engine` lays text out without
 * reading font bytes. The same bytes always decode to the same record.
 *
 * Only `kern` format 0 pairs adjust spacing. `GPOS`, `GSUB` and complex-script
 * shaping are not applied, so scripts needing them cannot be set.
 */
export interface IAutoMovieFont {
  /**
   * Font units per em from `head`, a positive integer; a size in metres divided
   * by it scales every length.
   *
   * @exclusiveMinimum 0
   */
  unitsPerEm: number;

  /** Typographic ascent above the baseline from `hhea`, font units. */
  ascender: number;

  /** Typographic descent from `hhea`, font units, negative below the baseline. */
  descender: number;

  /**
   * Extra space between lines from `hhea`, in font units; nonnegative in
   * well-formed fonts.
   */
  lineGap: number;

  /** One glyph per mapped Unicode code point, in increasing code point order. */
  glyphs: IAutoMovieFontGlyph[];

  /**
   * Kerning pairs by code point, ordered by left then right; empty without a
   * `kern` table.
   */
  kerning: IAutoMovieFontKerning[];

  /**
   * The `OS/2` `fsType` embedding permission bits, or `null` without an `OS/2`
   * table. Descriptive; compilation does not judge legal rights.
   */
  fsType: number | null;

  /** Descriptive `name` table records, each `null` when absent. */
  names: IAutoMovieFont.INames;
}

/** Named shapes of `IAutoMovieFont`. */
export namespace IAutoMovieFont {
  /** The `names` of `IAutoMovieFont`. */
  export interface INames {
    /** Name ID 1, the font family. */
    family: string | null;

    /** Name ID 13, the licence description. */
    licenseDescription: string | null;

    /** Name ID 14, the licence information URL. */
    licenseUrl: string | null;
  }
}
