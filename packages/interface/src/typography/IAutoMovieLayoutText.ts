import type { IAutoMovieFont } from "./IAutoMovieFont";

/**
 * Data contracts of laying a text run out from a decoded font.
 *
 * Lengths are in metres in the box frame: origin bottom-left, `+x` right, `+y`
 * up; the box spans `[0, width] × [0, height]`.
 */
export namespace IAutoMovieLayoutText {
  /**
   * A text run to set in a box.
   *
   * `engine` refuses, each with its own diagnostic: an unmapped code point,
   * named and never replaced; a word wider than the box; lines overflowing its
   * height; a nonpositive or non-finite size, box edge or line height.
   */
  export interface IProps {
    /** The decoded font; `engine` never reads font bytes. */
    font: IAutoMovieFont;

    /** The text; `\n` breaks a line, and U+0020 is the only wrap opportunity. */
    text: string;

    /**
     * Em size in metres, positive: one font unit is `size / unitsPerEm` metres.
     *
     * @exclusiveMinimum 0
     */
    size: number;

    /**
     * The box the text is set in, in metres, both edges positive. A line wider
     * than `width` wraps at its last U+0020 before the limit.
     */
    box: IPropsBox;

    /** Horizontal alignment of each line; default `"start"`, the left edge. */
    align?: "start" | "center" | "end";

    /**
     * Baseline-to-baseline distance as a multiple of ascender minus descender
     * plus line gap; default 1, positive.
     */
    lineHeight?: number;
  }

  /** The box object of {@link IProps}. */
  export interface IPropsBox {
    /** Box width, metres. */
    width: number;

    /** Box height, metres. */
    height: number;
  }

  /** One glyph placed on its line. */
  export interface IGlyph {
    /** The code point drawn. */
    codePoint: number;

    /** Box-local x of the glyph's origin on its baseline, metres. */
    x: number;

    /** Box-local y of the glyph's baseline, metres. */
    y: number;

    /** Zero-based line index, top line first. */
    line: number;
  }

  /** One set line. */
  export interface ILine {
    /** Advance width of the line, metres, kerning included. */
    width: number;

    /** Box-local y of the line's baseline, metres. */
    baseline: number;
  }

  /** The laid-out run. */
  export interface IResult {
    /** Placed glyphs in reading order, spaces included, line breaks omitted. */
    glyphs: IGlyph[];

    /**
     * Lines top first; the first baseline lies one scaled ascender below the
     * box's top.
     */
    lines: ILine[];

    /** Metres per font unit, `size / unitsPerEm`. */
    scale: number;
  }
}
