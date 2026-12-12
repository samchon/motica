/**
 * What the reader of a capture's pictures takes in, which sizes every contact
 * sheet.
 *
 * A vision model downsizes an image whose longest edge or whose visual-token
 * count exceeds a limit, and reads detail unreliably below a smallest edge.
 * The Claude vision guide states 1568 px and 1,568 tokens (2576 px and 4,784
 * tokens on newer models), about 750 pixels per token, and 200 px. A sheet is
 * laid out so its longest edge stays within `longest`, its area within
 * `pixels` and every cell's shorter edge reaches `smallest`, splitting into
 * more sheets when one cannot hold every cell, so no layout constant stands in
 * for the reader.
 */
export interface IAutoMovieCaptureBudget {
  /**
   * Longest edge in pixels of any sheet, the size above which the reader
   * downsizes an image.
   */
  longest: number;

  /**
   * Largest area in pixels of any sheet, the reader's visual-token limit times
   * its pixels per token, above which the reader downsizes the sheet even
   * when both edges are within `longest`.
   */
  pixels: number;

  /**
   * Smallest shorter edge in pixels of a sheet cell, below which the reader no
   * longer reads detail reliably. A still smaller than this keeps its own size,
   * because a cell never enlarges a still.
   */
  smallest: number;

  /**
   * How a still is reduced into its cell: `area` averages every pixel a cell
   * pixel covers, so thin lines survive; `nearest` copies one pixel, so exact
   * colours survive, as a render review that reads pixel values needs.
   */
  reduction: "area" | "nearest";
}
