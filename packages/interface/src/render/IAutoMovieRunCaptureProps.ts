import type { IAutoMovieCaptureCell } from "./IAutoMovieCaptureCell";
import type { IAutoMovieCaptureDrawing } from "./IAutoMovieCaptureDrawing";
import type { IAutoMovieCaptureFolder } from "./IAutoMovieCaptureFolder";
import type { IAutoMovieCapturePlan } from "./IAutoMovieCapturePlan";
import type { IAutoMovieCaptureVideoSource } from "./IAutoMovieCaptureVideoSource";

/**
 * An admitted capture plan and effectful host ports.
 * `AutoMovieRenderCapture.run` checks the folder's round identities and asks
 * for one draw per cell. It records draw and raster failures as failed rows. It
 * publishes the complete record after the still, sheet and comparison writes.
 * Storage and publication failures reject the run; optional video/section
 * values become null in the record when absent.
 */
export interface IAutoMovieRunCaptureProps {
  /** The capture, planned by `AutoMovieRenderCapture.plan`. */
  plan: IAutoMovieCapturePlan;

  /**
   * Draw one planned cell at the subject's exact raster.
   *
   * The returned picture must be writable because capture stamps labels into
   * its pixels; the host owns drawing-resource cleanup. The capture host
   * implements drawing. `AutoMovieRenderCapture.run` calls it in plan order,
   * up to two cells ahead of the one it writes, so a call can start before
   * the previous one settles. It records a rejected draw or wrong raster as a
   * failed cell.
   */
  draw: (cell: IAutoMovieCaptureCell) => Promise<IAutoMovieCaptureDrawing>;

  /** The capture's folder, opened for the plan's round and compared round. */
  folder: IAutoMovieCaptureFolder;

  /** Source revision the host draws from, such as a commit hash. */
  revision: string;

  /**
   * How a comparison pairs cells: `cell` for two captures of a drawn subject,
   * `time` for an encoded file against its source.
   */
  match: "cell" | "time";

  /**
   * The video file the stills come from, with its detected cuts, recorded as it
   * is; absent for a drawn subject.
   */
  video?: IAutoMovieCaptureVideoSource;

  /**
   * The subject owner's own section of the record, written as it is, such as a
   * motion case's verdicts and metrics. Absent when the owner has none.
   */
  section?: Readonly<Record<string, unknown>>;

  /**
   * Journal each drawn still so an interrupted capture can resume, and with
   * `reuse` take over the stills an interrupted run of the same capture
   * journaled. Absent journals nothing and draws every cell.
   */
  resume?: IAutoMovieRunCaptureProps.IResume;
}

/** Resume policy of a capture run. */
export namespace IAutoMovieRunCaptureProps {
  /**
   * How a capture journals and reuses its stills.
   *
   * The capture identity digests the plan, the revision, the match mode, the
   * section and `source`. Right after each drawn still, `<cell>.resume.json`
   * records that identity, the still's row and diagnostics, and a digest of its
   * own content. It spells out every `Infinity`, `-Infinity` and `-0`, which
   * JSON would write as `null` and `0`. A reused cell's diagnostics then reduce
   * exactly as the drawn ones did. A cell reuses its still only when its entry
   * passes that digest and names this identity, index and name. The still's
   * bytes must also hash to the recorded SHA-256. Any other cell is drawn. The
   * entries are removed before the complete record, so a resumed folder is
   * byte-identical to an uninterrupted one. The folder must be opened with
   * `resume` for the previous stills to survive.
   */
  export interface IResume {
    /**
     * Digest of what the draw reads beyond the plan and the revision, such as
     * the props, the backend and uncommitted source.
     */
    source: string;

    /** Reuse the proven stills of an interrupted run; false only journals. */
    reuse: boolean;

    /** Called with each cell whose journaled still was reused, not drawn. */
    reused?: (cell: IAutoMovieCaptureCell) => void;
  }
}
