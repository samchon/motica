import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCaptureLayout,
  IAutoMovieCaptureLayoutProps,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseCaptureAdmission } from "../capture-host/refuseCaptureAdmission";
import { countRasterSheetLines } from "../raster-processing/countRasterSheetLines";
import { measureRasterSheetCaption } from "../raster-processing/measureRasterSheetCaption";
import { CAPTURE_LAYOUT_EPSILON } from "./CAPTURE_LAYOUT_EPSILON";
import type { ICaptureLayoutGrid } from "./ICaptureLayoutGrid";
import type { ICaptureLayoutStrip } from "./ICaptureLayoutStrip";

/**
 * Lay out a capture's cells on contact sheets for a stated reader: every
 * sheet's longest edge within `budget.longest`, its area within
 * `budget.pixels`, every cell's shorter edge at least `budget.smallest`, and
 * the cells as large as those bounds allow.
 * Each cell's caption strip is reserved under it and counted against the
 * longest edge and the area, never taken from the cell: it holds as many lines as the
 * longest of `captions` wraps to at the cell's width, by
 * {@link countRasterSheetLines}, at the height
 * {@link measureRasterSheetCaption} gives, so every caption keeps every word
 * that identifies its cell.
 *
 * A cell keeps the still's proportions as pixel rounding permits, so a portrait
 * still gives upright cells. The smallest cell decides how many cells
 * one sheet can hold; when the cells do not fit one sheet they are spread
 * evenly over as few sheets as hold them. Cells come in groups of `group`, such
 * as the views and passes of one instant: when a group fits a row, a sheet
 * holds whole groups and its column count is a multiple of the group, so each
 * row starts a new group and no group is split between sheets. Among the grids
 * that hold a sheet's cells, the one giving the largest cell wins, ties going
 * to the grid with fewer empty cells, then to the one with fewer rows. A still
 * so elongated that one smallest cell exceeds the longest edge is shrunk to fit
 * it, and a sheet whose empty cells push its area over `pixels` shrinks its
 * cells to fit; only then does a cell fall under `smallest`, because a reader
 * would downsize a larger sheet anyway.
 *
 * Report a raster, count or group that is not a positive whole number,
 * or a reader budget that cannot fit the planned cells.
 *
 * ```ts
 * planCaptureLayout({
 *   width: 1280,
 *   height: 720,
 *   count: 50,
 *   group: 1,
 *   budget: { longest: 1568, pixels: 1176000, smallest: 200, reduction: "area" },
 *   captions: ["f30 1.000s"],
 * });
 * // cells of 366 x 206 with an 18 px caption strip, in 4 columns of 7 rows, 25 per sheet on 2 sheets
 * ```
 */
export function planCaptureLayout(
  props: IAutoMovieCaptureLayoutProps,
): IAutoMovieResult<IAutoMovieCaptureLayout, IAutoMovieCaptureAdmissionError, null> {
  const { width, height, count, budget } = props;
  for (const [key, value] of Object.entries({
    width,
    height,
    count,
    group: props.group,
  }))
    if (!Number.isSafeInteger(value) || value <= 0)
      return refuseCaptureAdmission(
        "layout", key, value, "A positive whole number.",
        `A capture layout's ${key} ${value} is not a positive whole number`,
        "Supply a positive raster and a nonempty capture plan.",
      );
  for (const [key, value] of Object.entries({
    longest: budget.longest,
    pixels: budget.pixels,
    smallest: budget.smallest,
  }))
    if (!Number.isSafeInteger(value) || value <= 0)
      return refuseCaptureAdmission(
        "layout", `request.budget.${key}`, value, "A positive whole number.",
        `A capture layout's ${key} budget ${value} is not a positive whole number`,
        "Supply a positive reader budget.",
      );

  // The smallest cell the reader can read, never larger than the still.
  const least: number = Math.min(1, budget.smallest / Math.min(width, height));
  const leastWidth: number = Math.ceil(width * least - CAPTURE_LAYOUT_EPSILON);
  const leastHeight: number = Math.ceil(
    height * least - CAPTURE_LAYOUT_EPSILON,
  );
  const columnsMost: number = Math.max(
    1,
    Math.floor(budget.longest / leastWidth),
  );

  // The caption strip under a cell: as many lines as the longest caption wraps to at the cell's width.
  function strip(cell: number, width: number = cellWidth(cell)): ICaptureLayoutStrip {
    const lines: number = countRasterSheetLines(
      props.captions,
      width,
      cell,
    );
    return { lines, height: measureRasterSheetCaption(cell, lines) };
  }
  const leastRow: number = leastHeight + strip(leastHeight).height;
  const rowsMost: number = Math.max(1, Math.floor(budget.longest / leastRow));

  // The most smallest cells, with their caption strips, one sheet's area holds.
  const cellsMost: number = Math.max(
    1,
    Math.floor(budget.pixels / (leastWidth * leastRow)),
  );
  // A cell's width at a cell height, as the layout returns it.
  function cellWidth(cell: number): number {
    return Math.max(
      1,
      Math.floor(width * (cell / height) + CAPTURE_LAYOUT_EPSILON),
    );
  }

  // Spread whole groups evenly over the fewest sheets that hold them; a group wider than a row is not kept whole.
  const group: number =
    props.group <= Math.min(columnsMost, cellsMost) ? props.group : 1;
  const groups: number = Math.ceil(count / group);
  const groupsMost: number = Math.min(
    Math.floor(columnsMost / group) * rowsMost,
    Math.floor(cellsMost / group),
  );
  const sheets: number = Math.ceil(groups / groupsMost);
  const perSheet: number = Math.min(count, Math.ceil(groups / sheets) * group);

  // The grid with the largest cell among column counts that are multiples of the group.
  let best: ICaptureLayoutGrid | null = null;
  const widest: number = Math.min(
    Math.ceil(perSheet / group) * group,
    Math.floor(columnsMost / group) * group,
  );
  for (let columns: number = group; columns <= widest; columns += group) {
    const rows: number = Math.ceil(perSheet / columns);
    if (rows > rowsMost) continue;

    // The tallest cell the row's width allows, lowered until it and its caption strip fit the row's share of the longest edge.
    const rowHeight: number = Math.floor(budget.longest / rows);
    let cell: number = Math.max(
      1,
      Math.min(
        rowHeight,
        Math.floor(
          height * Math.min(1, budget.longest / (columns * width)) + CAPTURE_LAYOUT_EPSILON,
        ),
      ),
    );
    while (cell > 1 && cell + strip(cell).height > rowHeight) cell--;
    while (
      cell > 1 &&
      columns * cellWidth(cell) * rows * (cell + strip(cell).height) >
        budget.pixels
    )
      cell--;
    // Width still needs its own bound when rounding the short side to 1 px.
    let rasterWidth: number = Math.min(cellWidth(cell), Math.floor(budget.longest / columns));
    let caption: ICaptureLayoutStrip = strip(cell, rasterWidth);
    while (rasterWidth > 0 && (
      cell + caption.height > rowHeight ||
      columns * rasterWidth * rows * (cell + caption.height) > budget.pixels
    )) {
      if (cell + caption.height > rowHeight) {
        rasterWidth = 0;
        break;
      }
      rasterWidth = Math.floor(budget.pixels / (columns * rows * (cell + caption.height)));
      if (rasterWidth !== 0) caption = strip(cell, rasterWidth);
    }
    if (rasterWidth === 0) continue;
    const scale: number = cell / height;
    if (
      best === null ||
      scale > best.scale ||
      (scale === best.scale &&
        (columns * rows < best.columns * best.rows ||
          (columns * rows === best.columns * best.rows && rows < best.rows)))
    )
      best = { columns, rows, scale, cell, width: rasterWidth, strip: caption };
  }

  if (best === null)
    return refuseCaptureAdmission(
      "layout", "request.budget", budget, "Room for a cell and its caption within the edge and area budgets.",
      "The capture budget cannot contain the requested cells and captions",
      "Increase the reader's longest edge or pixel budget.",
    );
  return {
    success: true,
    value: {
      cell: { width: best.width, height: best.cell },
      caption: best.strip.height,
      lines: best.strip.lines,
      columns: best.columns,
      rows: best.rows,
      perSheet,
      sheets,
      reduction: budget.reduction,
    },
  };
}
