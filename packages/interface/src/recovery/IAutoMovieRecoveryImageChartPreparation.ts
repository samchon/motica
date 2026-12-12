import type { IAutoMovieRecoveryError } from "../errors/IAutoMovieRecoveryError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/**
 * Admission and row checks for a supplied horizontal orthographic pixel chart.
 * The row checker accepts adjacent rows in either scan direction. The measured
 * observation view owns its published increasing Y order.
 */

export namespace IAutoMovieRecoveryImageChartPreparation {
  /**
   * Result of the operation: Admit the camera and its representable physical
   * image bounds.
   */
  export interface IResult {
    /**
     * Check one measured row and, when supplied, its previously admitted
     * neighbor in the same chart. A neighboring pair must be one raster row
     * apart, with horizontal overlap or diagonal contact. Either scan direction
     * is accepted. Omit the neighbor to check the row independently.
     */
    checkRow(
      row: IRow,
      previous?: IRow,
      sourceRow?: number,
    ): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> | null;
  }

  /** One occupied row and its observed pixel-cell support. */
  export interface IRow {
    /** Physical Y of the occupied pixel-row center, in millimetres. */
    yMm: number;
    /** Lower occupied pixel-cell edge along image U, in millimetres. */
    lowerMm: number;
    /**
     * Upper occupied pixel-cell edge along image U, in millimetres. Greater
     * than lowerMm.
     */
    upperMm: number;
  }
}
