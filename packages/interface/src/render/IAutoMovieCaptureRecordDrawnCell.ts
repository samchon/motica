import type { IAutoMovieCaptureRecord } from "./IAutoMovieCaptureRecord";
import type { IAutoMovieInspectionTrail } from "./IAutoMovieInspectionTrail";

/** A drawn still whose retained bytes can be checked by the consumer. */
export interface IAutoMovieCaptureRecordDrawnCell
  extends IAutoMovieCaptureRecord.IObservedCellAddress {
  /** The cell wrote a still. */
  readonly success: true;
  /** Plain name of the still inside the round. */
  readonly file: string;
  /**
   * Lowercase hexadecimal SHA-256 of the stored file bytes.
   *
   * @pattern ^[0-9a-f]{64}$
   */
  readonly fileSha256: string;

  /**
   * Source-backed trail segments admitted from the retained still record,
   * absent when the draw supplies no such evidence.
   */
  readonly motionTrails?: readonly IAutoMovieInspectionTrail[];
}
