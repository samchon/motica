import type { IAutoMovieCaptureResolution } from "./IAutoMovieCaptureResolution";
import type { IAutoMovieCaptureSelection } from "./IAutoMovieCaptureSelection";
import type { IAutoMovieCaptureTime } from "./IAutoMovieCaptureTime";
import type { IAutoMovieInspectionDroppedLabel } from "./IAutoMovieInspectionDroppedLabel";
import type { IAutoMovieInspectionPick } from "./IAutoMovieInspectionPick";
import type { IAutoMovieInspectionTrail } from "./IAutoMovieInspectionTrail";

/**
 * Records what a planned capture cell draws, its sheet position and its
 * outcome.
 *
 * The capture run creates one record per planned cell. Consumers borrow its
 * nested selection, time and resolution data, which may remain mutable. Subject
 * time, sheet position and pixel hash identify different aspects of the cell.
 */
export type IAutoMovieCaptureCellRecord =
  IAutoMovieCaptureCellRecord.ICellMetadata &
    (IAutoMovieCaptureCellRecord.IDrawn | IAutoMovieCaptureCellRecord.IFailed);

/** Metadata and outcomes of a recorded capture cell. */
export namespace IAutoMovieCaptureCellRecord {
  /** What a planned cell draws and where it sits, whatever its outcome. */
  export interface ICellMetadata {
    /** Position in the plan, from zero. */
    index: number;

    /** The cell's name, its still's file stem. */
    name: string;

    /** Which objects the cell draws. */
    selection: IAutoMovieCaptureSelection;

    /** The instant drawn. */
    time: IAutoMovieCaptureTime;

    /** The view text drawn through. */
    view: string;

    /** The shade drawn in. */
    pass: string;

    /**
     * Label of the subject's named instant at the cell's second, or null when
     * the second is not one.
     */
    label: string | null;

    /**
     * Id of the build-up stage whose completed state the cell draws, present
     * only when the plan draws stages. An audit reads the stage here without
     * parsing the cell name.
     */
    stage?: string;

    /** File name of the sheet the cell is on. */
    sheet: string;

    /** Row of the cell on its sheet, from zero at the top. */
    row: number;

    /** Column of the cell on its sheet, from zero at the left. */
    column: number;
  }

  /** A cell whose draw failed, with the failure's message. */
  export interface IFailed {
    /** The draw function failed; the sheet shows a marked cell in its place. */
    success: false;

    /** The failure's message. */
    cause: string;
  }

  /** A still written to the capture folder, with the evidence it drew. */
  export interface IDrawn {
    /** The still was drawn and written. */
    success: true;

    /** File name of the still. */
    file: string;

    /**
     * Content hash of the still's pixels, from
     * `AutoMovieRenderPicture.hashRasterImage`.
     */
    hash: string;

    /**
     * Lowercase hexadecimal SHA-256 of the stored still's encoded file bytes.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    fileSha256: string;

    /**
     * Identity of the renderer that drew it, or null when the host did not
     * state it.
     */
    backend: string | null;

    /**
     * Resolved camera as written by the host, or null if omitted. A draw page
     * writes its `IAutoMovieInspectionCamera` as JSON.
     */
    camera: string | null;

    /**
     * A fixed view with its scale and up direction when needed. A later round
     * copies the text to draw the same camera. Null if the host omitted it.
     */
    repeat: string | null;

    /**
     * Topmost resolved paths and counts for each request and view pattern, or
     * null if omitted.
     */
    resolved: IAutoMovieCaptureResolution[] | null;

    /**
     * Selected source-backed motion trail segments written with this still,
     * including their bounded samples. Absent when that evidence was not read.
     */
    readonly motionTrails?: readonly IAutoMovieInspectionTrail[];

    /**
     * Requested labels the still omits, each with its reason. Absent when every
     * requested label was stamped or none was requested.
     */
    readonly droppedLabels?: readonly IAutoMovieInspectionDroppedLabel[];

    /**
     * What lies under each point the cell's request picks, in the request's
     * order. Absent when the request picks none or the host did not state it.
     */
    readonly picks?: readonly IAutoMovieInspectionPick[];
  }
}
