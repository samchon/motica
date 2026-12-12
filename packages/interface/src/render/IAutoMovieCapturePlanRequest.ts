import type { AutoMovieCaptureStages } from "./AutoMovieCaptureStages";
import type { AutoMovieInspectionShade } from "./AutoMovieInspectionShade";
import type { IAutoMovieCaptureBudget } from "./IAutoMovieCaptureBudget";
import type { IAutoMovieCaptureSampling } from "./IAutoMovieCaptureSampling";
import type { IAutoMovieInspectionRequest } from "./IAutoMovieInspectionRequest";

/**
 * Everything one capture asks for: the subject, its times, views, passes and
 * selections, the reader budget, the round, and the inspection of every still.
 * `parseCapturePlanRequest` reads it from named text values, and
 * `formatCapturePlanRequest` writes it back.
 *
 * It names no subject's content. `AutoMovieRenderCapture.plan` checks the
 * views, times and mark kinds against an `IAutoMovieCaptureSubject`. Only the
 * host learns what the subject offers, from the page.
 */
export interface IAutoMovieCapturePlanRequest {
  /** Name of the subject the host loads, or null for the host's only subject. */
  subject: string | null;

  /** Which seconds are drawn besides the frames around the events. */
  sampling: IAutoMovieCaptureSampling;

  /**
   * Subject seconds of contacts, joins and decisive instants; every frame of
   * the subject's grid within `window` frames of each is drawn.
   */
  events: number[];

  /**
   * One played source event, replacing the ordinary time sampling when
   * supplied.
   */
  cue?: IAutoMovieCapturePlanRequest.ICue;

  /**
   * Frames drawn on each side of an event or cut, a whole number. Zero draws
   * only the frame nearest the instant.
   *
   * @multipleOf 1
   */
  window: number;

  /**
   * `scdet` score from 0 to 100 at which a frame of a video file starts a new
   * scene. The frames around a cut are drawn like an event's. FFmpeg's default
   * is 10. A drawn subject has no cuts and ignores it.
   *
   * @minimum 0
   * @maximum 100
   */
  threshold: number;

  /**
   * View texts the stills are drawn through, each read by the inspection core's
   * view grammar, in drawing order. Never empty.
   */
  views: string[];

  /**
   * Shades the stills are drawn in, in drawing order, sharing each view's
   * camera. Never empty; the first equals `inspection.shade`.
   */
  passes: AutoMovieInspectionShade[];

  /**
   * Path pattern of the units whose selections are swept, each drawn alone and
   * with the neighbours within `margin`; null draws the request's own selection
   * once.
   */
  sweep: string | null;

  /**
   * Gap in metres between two units' boxes that still makes them neighbours in
   * a sweep, zero or more.
   */
  margin: number;

  /**
   * Whether every selection is drawn once per stage of the subject's build-up,
   * and how; absent draws no stages.
   */
  stages?: AutoMovieCaptureStages;

  /** The reader the sheets are laid out for. */
  budget: IAutoMovieCaptureBudget;

  /**
   * Name this capture is kept under among the subject's rounds, or null to
   * replace the unnamed capture.
   */
  round: string | null;

  /**
   * Name of an earlier round this capture is compared against, or null for no
   * comparison.
   */
  compare: string | null;

  /**
   * Largest channel difference in bytes, 0 to 255, that a comparison counts as
   * unchanged.
   *
   * @minimum 0
   * @maximum 255
   */
  tolerance: number;

  /** What every still shows: selection, shade, marks, cut and stroke. */
  inspection: IAutoMovieInspectionRequest;
}

/** Event cues of a capture plan request. */
export namespace IAutoMovieCapturePlanRequest {
  /** A source event and, for repeated plays, the sequence entry to capture. */
  export interface ICue {
    /** Exact id from the shot's source event. */
    readonly id: string;

    /** Zero-based sequence entry. Required when the id plays more than once. */
    readonly entry?: number;
  }
}
