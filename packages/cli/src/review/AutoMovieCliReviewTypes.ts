import type { IAutoMovieCliReviewObservation } from "./IAutoMovieCliReviewObservation";

/** Named contracts for review command inputs, admitted options and reports. */
export namespace AutoMovieCliReviewTypes {
  /** Inspector playback recording options. */
  export interface InspectorOptions {
    /** URL of the inspector page to record. */
    url: string;
    /** Wall-clock playback seconds to record. */
    seconds: number;
    /** The output directory, or null to use the default. */
    out: string | null;
  }

  /** File-bound mark, rebind or replay options. */
  export interface FileOptions {
    /** The production artifact to review, when supplied. */
    file: string | null;
    /** The saved mark to rebind or replay, when supplied. */
    mark: string | null;
    /** The point or range requested for review, when supplied. */
    requested: IAutoMovieCliReviewObservation["requested"] | null;
    /** Reviewer notes to store, when supplied. */
    note: string | null;
    /** The reviewer identity stored in the observation. */
    reviewer: IAutoMovieCliReviewObservation["reviewer"];
    /** The reviewer's decision on the requested scope. */
    decision: IAutoMovieCliReviewObservation["decision"];
    /** The playback or frame scope the reviewer actually inspected. */
    viewed: IAutoMovieCliReviewObservation["viewed"];
    /** The output directory, or null to use the default. */
    out: string | null;
    /**
     * The points to pick, as the `pick` request key spells them, such as
     * `0.4:0.6,0.5:0.9`. Absent picks nothing, except that a rebind picks the
     * earlier mark's points again.
     */
    pick?: string;
    /**
     * The subject module a pick is drawn from. Absent, a rebind takes the
     * earlier mark's; a new mark with `pick` needs it.
     */
    module?: string;
    /**
     * The props file handed to that module. Absent, a rebind that takes the
     * earlier module takes its props too.
     */
    props?: string;
  }

  /** Admitted inspector playback recording. */
  export interface IInspectorOperation extends InspectorOptions {
    /** Discriminates an inspector recording. */
    type: "inspector";
  }

  /** Admitted new mark at a selected time of a published file. */
  export interface ICreateMark extends FileOptions {
    /** Discriminates a new mark. */
    type: "create";
    /** The published production artifact to mark. */
    file: string;
    /** A new mark names no earlier receipt. */
    mark: null;
    /** The film second or half-open range to mark. */
    requested: IAutoMovieCliReviewObservation["requested"];
    /** Reviewer notes to store. */
    note: string;
  }

  /**
   * Admitted explicit rebind of an earlier mark to a selected time of a file.
   *
   * A null `note` reuses the earlier receipt's note.
   */
  export interface IRebindMark extends FileOptions {
    /** Discriminates a rebind. */
    type: "rebind";
    /** The published production artifact to mark. */
    file: string;
    /** The earlier receipt to rebind. */
    mark: string;
    /** The film second or half-open range to mark. */
    requested: IAutoMovieCliReviewObservation["requested"];
  }

  /**
   * Admitted replay of an earlier mark.
   *
   * A non-null `file` replaces the receipt's file, such as an archived copy,
   * and must still have the recorded SHA-256.
   */
  export interface IReplayMark extends FileOptions {
    /** Discriminates a replay. */
    type: "replay";
    /** The earlier receipt to replay. */
    mark: string;
    /** A replay selects the receipt's own time. */
    requested: null;
    /** A replay keeps the receipt's note. */
    note: null;
    /** A replay keeps the receipt's reviewer. */
    reviewer: null;
    /** A replay keeps the receipt's decision. */
    decision: null;
    /** A replay keeps the receipt's viewed scope. */
    viewed: null;
  }

  /** One admitted file review operation. */
  export type FileOperation = ICreateMark | IRebindMark | IReplayMark;

  /** The admitted inspector or file review option shape. */
  export type Options = IInspectorOperation | FileOperation;

  /** Inputs for running `automovie review`. */
  export interface ReviewProps {
    /** The tokens after `review`. */
    args: readonly string[];

    /** The production's root folder, the working directory. */
    root: string;

    /** The environment, read for `CHROME_PATH`. */
    env: Readonly<Record<string, string | undefined>>;
  }

  /** Inputs for creating, rebinding or replaying a file review mark. */
  export interface ReviewFileProps {
    /** The file review operation, used as given. */
    options: FileOperation;

    /** The production root for user paths and project-installed packages. */
    root: string;

    /**
     * Process environment used to resolve FFmpeg on replay and Chromium for a
     * pick.
     */
    env: Readonly<Record<string, string | undefined>>;

    /**
     * Draws the one capture cell a picked mark records. Absent, the
     * production's own `automovie capture` runs with those tokens in `root`.
     */
    capture?: PickCapture;
  }

  /**
   * Run a capture with the tokens `automovie capture` takes and hand back the
   * record it wrote, rejecting when its cell was not drawn.
   */
  export type PickCapture = (
    args: readonly string[],
  ) => Promise<IPickCaptureRecord>;

  /** The capture record a pick capture wrote. */
  export interface IPickCaptureRecord {
    /** The record file's absolute path. */
    file: string;

    /** The record's text, exactly as written to the file. */
    text: string;
  }

  /** Inputs for recording inspector playback. */
  export interface PlaybackProps {
    /** Playwright's `chromium`, loaded from the production. */
    chromium: unknown;

    /** URL of the inspector page to record. */
    url: string;

    /** Wall-clock seconds observed after Play is pressed. */
    seconds: number;

    /** Folder the video is written into. */
    out: string;

    /** The environment, read for `CHROME_PATH`. */
    env: Readonly<Record<string, string | undefined>>;
  }

  /** One reading of the inspector time readout. */
  export interface PlaybackReading {
    /** Wall-clock seconds elapsed since Play was pressed. */
    elapsedSeconds: number;
    /** The time readout displayed by the inspector. */
    text: string;
  }

  /** Inspector playback recording and page errors. */
  export interface PlaybackRecord {
    /** Path of the recorded video file. */
    video: string;

    /** Each reading of the time readout, with wall seconds since Play. */
    readings: PlaybackReading[];

    /** The page's script errors. */
    errors: string[];
  }
}
