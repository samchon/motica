import type { IAutoMovieInspectionTrail } from "@automovie/interface";

/**
 * A persisted still reference before it has been read or hashed.
 */
export interface IStoredStill {
  /**
   * The record's successful draw state.
   */
  readonly success: true;
  /**
   * A plain stored still name.
   */
  readonly file: string;
  /**
   * Lowercase hexadecimal SHA-256 of the encoded file.
   *
   * @pattern ^[0-9a-f]{64}$
   */
  readonly fileSha256: string;
  /**
   * Source-backed trails validated in the retained drawn row, when present.
   */
  readonly motionTrails?: readonly IAutoMovieInspectionTrail[];
}
