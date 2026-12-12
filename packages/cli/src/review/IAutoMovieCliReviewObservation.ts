import type {
  IAutoMovieDeliveryContentAudit,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionPickPoint,
} from "@automovie/interface";

import type { IResolvedReviewCut } from "../internal/review/IResolvedReviewCut";
import type { IUnassignedReviewCut } from "../internal/review/IUnassignedReviewCut";

/**
 * A review mark bound to the published file and the inspection its reviewer
 * explicitly reports, and, when the reviewer pointed at the picture, what the
 * current source draws under those points.
 */
export interface IAutoMovieCliReviewObservation {
  /** The receipt format. */
  version: 1;
  /** The delivered subject named by its published render report. */
  subject: string;
  /** The video path, production-relative when possible, with forward slashes. */
  file: string;
  /**
   * Lowercase SHA-256 of the complete file, including its soundtrack.
   *
   * @pattern ^[0-9a-f]{64}$
   */
  sha256: string;
  /** The reviewer's original description of the issue or observation. */
  note: string;
  /** The explicitly named reviewer, or null for a navigation mark. */
  reviewer: string | null;
  /**
   * The reviewer's decision on the requested scope, or null for a navigation
   * mark.
   */
  decision: "accepted" | "needs-repair" | null;
  /**
   * What the reviewer explicitly inspected, or null for a navigation mark. A
   * still decision is scoped to a single decoded frame.
   */
  viewed: "still" | "playback" | "listening" | null;
  /**
   * The selected film time in seconds, or half-open interval when to is
   * present.
   */
  requested: IAutoMovieCliReviewObservation.IRequested;
  /**
   * Native decoded coverage proven by the published report, or null when
   * unavailable.
   */
  observed: IAutoMovieCliReviewObservation.IObserved | null;
  /** A reason when native coverage could not be established. */
  unavailable: string | null;
  /** The single source occurrence or why it could not be assigned. */
  cut: IResolvedReviewCut | IUnassignedReviewCut;
  /** Production-relative receipt of the earlier mark when explicitly rebound. */
  previous: string | null;
  /**
   * What lies under the points the reviewer pointed at, drawn from the
   * production as it builds now. Absent for a mark made without `--pick`, whose
   * receipt has no such member at all.
   */
  picks?: IAutoMovieCliReviewObservation.IPicks;
}

/** The parts of a review observation. */
export namespace IAutoMovieCliReviewObservation {
  /**
   * The picks of one review mark: the points, the one capture cell that
   * answered them, and the scope of that answer.
   *
   * The cell draws the `film` view of the production's current source at the
   * marked instant. That the same source drew the delivered bytes is not
   * established: the render report proves the bytes, not the source behind
   * them, so `source` says the picks describe the current source only.
   */
  export interface IPicks {
    /**
     * The scope of the picks: the production as it builds now, at the marked
     * instant, not proven to be the source that drew the delivered file.
     */
    source: "current-source";
    /** The points asked, fractions of the picture from its top-left corner. */
    points: IAutoMovieInspectionPickPoint[];
    /**
     * The film second the cell drew: the presentation time of the first
     * observed frame, or the requested second without a native grid.
     */
    seconds: number;
    /** The subject module the cell was drawn from, production-relative. */
    module: string;
    /** The props file handed to the module, or null for none. */
    props: string | null;
    /** The cell's capture record, production-relative with forward slashes. */
    record: string;
    /**
     * Lowercase SHA-256 of the capture record file.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    sha256: string;
    /** What lies under each point, in the points' order, from the record. */
    results: IAutoMovieInspectionPick[];
  }

  /** A requested film second, or a half-open film-second interval. */
  export interface IRequested {
    /** The selected second, or the interval's inclusive start. */
    from: number;
    /** The interval's exclusive end, or null for a single second. */
    to: number | null;
  }

  /** Decoded frames of the published file that intersect the request. */
  export interface IObserved {
    /** First frame intersecting the request, counted from zero. */
    firstFrame: number;
    /** Frame index just after the final frame intersecting the request. */
    endFrame: number;
    /** Total verified output frames, to clip adjacent context at EOF. */
    frameCount: number;
    /** Native inclusive presentation timestamp of the first frame. */
    start: IAutoMovieDeliveryContentAudit.ITimestamp;
    /** Native exclusive end of the final frame. */
    end: IAutoMovieDeliveryContentAudit.ITimestamp;
  }
}
