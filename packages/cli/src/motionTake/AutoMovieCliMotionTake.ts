import { AutoMovieEngineMotionTake } from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionTake,
  IAutoMoviePose,
  IAutoMoviePreparePlaybackTimeline,
  IAutoMovieSequence,
  IAutoMovieShot,
} from "@automovie/interface";

import { openMotionTake } from "../internal/motionTake/openMotionTake";
import { runMotionTakeCommand } from "../internal/motionTake/runMotionTakeCommand";

/** Save, reopen and branch reproducible Human motion takes in a production. */
export namespace AutoMovieCliMotionTake {
  /** Files, root and optional creation mode for a single take operation. */
  export interface IOpenInput {
    /** Production root used to resolve the source, packages and artifact. */
    root: string;
    /** Production-relative trusted module exporting `createMotionTakeSource`. */
    source: string;
    /** Production-relative path of the artifact to read or publish. */
    artifact: string;
    /** Omit to reopen. Creation requires an unused artifact destination. */
    create?:
      | ({ mode: "save" } & Parameters<
          typeof AutoMovieEngineMotionTake.resolveMotionTakeAnchor
        >[2])
      | { mode: "branch" };
  }

  /** The reusable reads a replay needs from the production's motion runtime. */
  export interface IPerformance {
    /** Total source seconds. */
    readonly end: number;
    /** People included in the prepared take. */
    readonly performers: readonly IAutoMovieMotionHumanPerformer[];
    /** Sample a named person at exact source seconds. */
    pose(subject: string): (t: number) => IAutoMoviePose;
    /** Return the named person's admitted actions in source order. */
    segments(subject: string): readonly IAutoMovieMotionHumanSegment[];
  }

  /** Prepared original and optional branch, reusable for source-time reads. */
  export interface IReplay {
    /** The original performance compiled from the selected shot. */
    source: IPerformance;
    /** The alternative with its admitted continuation, when a branch exists. */
    branch?: IPerformance;
    /** Source seconds at which the branch starts. */
    branchStart?: number;
    /** Return the prepared performance for a source time and edit occurrence. */
    performanceAt: (seconds: number, entry?: number) => IPerformance;
  }

  /** An admitted artifact and the prepared runtime selected by its anchor. */
  export interface IOpenResult {
    /** The admitted take, including its input provenance. */
    take: IAutoMovieMotionTake;
    /** The runtime compiled from the trusted source. */
    replay: IReplay;
  }

  /** A cut admitted for playback before a motion take is published. */
  export interface ICutTimeline {
    /** Edited sequence in the original authored order. */
    sequence: IAutoMovieSequence;
    /** Shot sources used for this edit. */
    shots: readonly IAutoMovieShot[];
    /** Prepared source-to-output clock mapping. */
    prepared: IAutoMoviePreparePlaybackTimeline.IResult;
  }

  /** Independently usable data from a refused open, save or branch. */
  export interface IOpenFallback {
    /** Admitted edit when selection or replay refused after cut preparation. */
    cut?: ICutTimeline;
    /** Compiled original source when its requested continuation refused. */
    replay?: IReplay;
  }

  /** Findings from editorial admission and authored motion compilation. */
  export type IOpenError = IAutoMovieConstraintError | IAutoMovieMotionError;

  /**
   * Verify provenance and prepare replay of the authored edit.
   *
   * Save and branch publish only after admission. Open trusted source modules,
   * which execute as production code.
   *
   * @param props Production root, source and artifact paths, and creation mode.
   * @returns The admitted take and the prepared Human performance reader.
   * @throws On unavailable inputs or an artifact whose provenance no longer matches.
   */
  export async function open(
    props: AutoMovieCliMotionTake.IOpenInput,
  ): ReturnType<typeof openMotionTake> {
    return openMotionTake(props);
  }

  /**
   * Execute `save`, `open` or `branch`. The `open` result records performer
   * poses at the saved anchor.
   *
   * @param props Production root and arguments following `motion-take`.
   * @returns The command's JSON output.
   * @throws On invalid command arguments or an unavailable host artifact.
   */
  export async function run(props: {
    root: string;
    args: readonly string[];
  }): ReturnType<typeof runMotionTakeCommand> {
    return runMotionTakeCommand(props);
  }
}
