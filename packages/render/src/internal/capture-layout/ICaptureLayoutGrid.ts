import type { ICaptureLayoutStrip } from "./ICaptureLayoutStrip";

/** The best capture sheet grid found so far. */
export interface ICaptureLayoutGrid {
  /** The sheet's columns. */
  columns: number;

  /** The sheet's rows. */
  rows: number;

  /** The scale applied to each frame. */
  scale: number;

  /** The cell height in pixels. */
  cell: number;

  /** The cell width after enforcing both raster budgets. */
  width: number;

  /** Wrapped caption dimensions at the selected cell width. */
  strip: ICaptureLayoutStrip;
}
