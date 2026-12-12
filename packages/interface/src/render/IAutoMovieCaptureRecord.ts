import type { IAutoMovieCaptureCellRecord } from "./IAutoMovieCaptureCellRecord";
import type { IAutoMovieCaptureCompleteRecord } from "./IAutoMovieCaptureCompleteRecord";
import type { IAutoMovieCaptureRecordDrawnCell } from "./IAutoMovieCaptureRecordDrawnCell";
import type { IAutoMovieCaptureRecordFailedCell } from "./IAutoMovieCaptureRecordFailedCell";
import type { IAutoMovieCaptureRecordRunning } from "./IAutoMovieCaptureRecordRunning";
import type { IAutoMovieCaptureTime } from "./IAutoMovieCaptureTime";
import type { IAutoMovieInspectionDiagnostics } from "./IAutoMovieInspectionDiagnostics";

/**
 * The `record.json` a capture writes in its folder. It holds enough to repeat
 * every cell and to know which were not drawn. It also holds the drawn samples'
 * diagnostics and every file the capture owns.
 *
 * A capture first writes a `running` record listing the files it is about to
 * write, and the `complete` record last. A folder interrupted at any step still
 * says which files the capture owns, and the next run replaces them. The record
 * keeps the source revision, the input, the time, the resolved camera, the
 * pass, the raster and the renderer. It keeps a cell that could not be drawn
 * with its cause.
 */
export type IAutoMovieCaptureRecord =
  | IAutoMovieCaptureRecordRunning
  | IAutoMovieCaptureCompleteRecord;

/** Comparison evidence and observations of a capture record. */
export namespace IAutoMovieCaptureRecord {
  /** The evidence of an earlier round needed for a new round's comparison. */
  export interface IComparison {
    /**
     * Earlier cells in capture order, with their comparison identity and
     * output.
     */
    readonly rows: readonly IAutoMovieCaptureCellRecord[];

    /** Earlier audit when the round recorded its inspection diagnostics. */
    readonly diagnostics?: IAutoMovieInspectionDiagnostics.IAudit;
  }

  /** The already recorded facts for one diagnostic selection. */
  export interface IObserved extends IAutoMovieInspectionDiagnostics.IObservations {
    /** Name of the captured subject. */
    readonly subject: string;

    /** Cell identity, clock and still information in capture order. */
    readonly rows: readonly IObservationCell[];

    /** Compared errors with incomplete coverage, in record order. */
    readonly unmatched: readonly IUnmatchedError[];
  }

  /** One recorded cell and its draw outcome. */
  export type IObservationCell =
    | IAutoMovieCaptureRecordDrawnCell
    | IAutoMovieCaptureRecordFailedCell;

  /** A compared error for which an audit lacks coverage. */
  export interface IUnmatchedError {
    /** The source-owned continuity occurrence. */
    readonly scope: string;
    /** Name of its diagnostic check. */
    readonly check: string;
    /** The check's evidence identity. */
    readonly key: string;
    /** Uncovered intervals in seconds, absent when their extent is unknown. */
    readonly uncovered?: readonly IAutoMovieInspectionDiagnostics.IInterval[];
  }

  /** Address of one sample in a capture's view, render pass and clock. */
  export interface IObservedCellAddress {
    /** Recorded view text. */
    readonly view: string;
    /** Recorded render pass. */
    readonly pass: string;
    /** Recorded subject clock and any corresponding frame. */
    readonly time: IAutoMovieCaptureTime;
  }
}
