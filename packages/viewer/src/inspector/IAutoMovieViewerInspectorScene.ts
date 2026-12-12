import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCapturePlanRequest,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionDroppedLabel,
  IAutoMovieInspectionLegendEntry,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionTrail,
} from "@automovie/interface";
import type { IAutoMovieRenderApplyInspectionProps } from "@automovie/render";

/** Control a subject mounted on the inspector canvas. */
export interface IAutoMovieViewerInspectorScene {
  /**
   * Schedule the new request for the next frame once the instance is ready.
   *
   * Reapply changed inspection settings and seek when the first second
   * changes. Keep the previous drawing on refusal and report its reason.
   * Applying the same request object again has no effect.
   */
  apply(request: IAutoMovieCapturePlanRequest): void;

  /**
   * Show or hide witness cubes on the next frame.
   *
   * Checks, reports and console incidents continue in either state.
   */
  overlay(show: boolean): void;

  /**
   * End the mount once.
   *
   * Cancel the pending frame, restore inspection and dispose the renderer.
   * Dispose the instance on arrival if it is still loading.
   */
  dispose(): void;
}

/** The console incidents a scene reports. */
export namespace IAutoMovieViewerInspectorScene {
  /**
   * What joined the samples of a reported span: `frames` for checks at
   * consecutive output frames, `playback` for painted samples of one
   * uninterrupted playback, whose unpainted film in between was not checked.
   */
  export type EpisodeBasis = "frames" | "playback";

  /**
   * One console incident: a confirmed error's first visit, or a closed span of
   * its observations.
   */
  export type IIncident = IFirstIncident | IEpisodeIncident;

  /** A confirmed error's first visit in the mount's recent history. */
  export interface IFirstIncident {
    /** Discriminates a first visit. */
    kind: "first";

    /** The finding and the time it was observed at. */
    observation: IAutoMovieInspectionDiagnostics.IObservation;
  }

  /**
   * A closed span of one finding's observations, reported only when it joins
   * more than one sample and includes a new observation.
   */
  export interface IEpisodeIncident {
    /** Discriminates a closed span. */
    kind: "episode";

    /** What joined the span's samples. */
    basis: EpisodeBasis;

    /** The span's first, worst and last observations and its sample count. */
    episode: IAutoMovieInspectionDiagnostics.IEpisode;

    /**
     * The time of the span's first sample, which can differ from the first
     * observation's witness time.
     */
    firstSample: IAutoMovieInspectionDiagnostics.ITime;
  }

  /** Subject facts after its first draw. */
  export interface IFacts {
    /** Drawn objects in scene order, followed by the supplied marks. */
    paths: string[];

    /** Marks and their styles on the first draw. */
    marks: NonNullable<IAutoMovieRenderApplyInspectionProps["marks"]>;

    /** Declared kinds, including those absent from the first draw. */
    markKinds?: IAutoMovieRenderApplyInspectionProps["markKinds"];

    /** Subject view names followed by named viewpoints for fitted views. */
    views: string[];

    /** Width in pixels of a still of the subject. */
    width: number;

    /** Height in pixels of a still of the subject. */
    height: number;

    /** The subject's duration in seconds. */
    durationSeconds: number;

    /** Frame rate of the time slider's grid. */
    fps: number;
  }

  /** The labels of one paused picture, placed for the canvas as laid out. */
  export interface ILabels {
    /**
     * Each kept label: its path, its text, and its top-left corner in CSS
     * pixels from the canvas's top-left.
     */
    labels: ILabel[];

    /**
     * Height of the stamp's label box in CSS pixels, which the overlap was
     * decided for.
     */
    lineHeight: number;

    /**
     * How many asked labels were dropped because they would overlap a kept one,
     * lie behind the camera or fall outside the picture or its depth.
     */
    dropped: number;

    /** Each requested label omitted from this picture, with its reason. */
    droppedLabels: readonly IAutoMovieInspectionDroppedLabel[];
  }

  /** One kept label and the paint box it was placed at. */
  export interface ILabel {
    /** The labelled path. */
    path: string;

    /** The text shown. */
    text: string;

    /** CSS pixels from the canvas's left edge. */
    left: number;

    /** CSS pixels from the canvas's top edge. */
    top: number;

    /** Width of the admitted paint box in CSS pixels. */
    width: number;
  }

  /** Reports from the mounted inspector scene. */
  export interface IReport {
    /** The instance is ready and drawn once. */
    ready(facts: IFacts): void;

    /** Report after applying a request and after each paused draw. */
    legend(entries: IAutoMovieInspectionLegendEntry[]): void;

    /** Report labels after each paused draw and clear them on playback. */
    labels(placed: ILabels): void;

    /** Report a draw failure and clear it on the next successful draw. */
    error(message: string | null, findings?: readonly IAutoMovieCaptureAdmissionError[]): void;

    /**
     * Findings and coverage of a painted production sample when the subject
     * provides diagnostics.
     */
    diagnostics?(packet: IAutoMovieInspectionDiagnostics): void;

    /** Report trails for the drawn selection. An empty list clears them. */
    motionTrails?(
      trails: readonly IAutoMovieInspectionTrail[],
      seconds: number,
    ): void;

    /**
     * Report picks in request order after each paused draw.
     *
     * An empty list clears the picks on playback or when no point is requested.
     */
    picks?(picks: readonly IAutoMovieInspectionPick[], seconds: number): void;

    /**
     * Console evidence from the current mount's confirmed diagnostic
     * observations.
     */
    diagnosticIncident?(entry: IIncident): void;

    /**
     * The scene refused a request; `request` is the one it still draws and
     * `message` why.
     */
    refused(
      request: IAutoMovieCapturePlanRequest,
      message: string,
      findings?: readonly IAutoMovieCaptureAdmissionError[],
    ): void;
  }
}
