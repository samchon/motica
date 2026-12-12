import type {
  IAutoMovieCaptureObservationError,
  IAutoMovieCaptureRecord,
  IAutoMovieDeliveryContentAudit,
  IAutoMovieCaptureClockError,
  IAutoMovieInspectionPick,
  IAutoMovieResult,
  IAutoMovieRetainedWorldRootComparison,
} from "@automovie/interface";

import { readCaptureObservation } from "../internal/capture-inspection/readCaptureObservation";
import { readCapturePicks } from "../internal/capture-inspection/readCapturePicks";
import { isCaptureFileName } from "../internal/capture-journal/isCaptureFileName";
import { readOwnedCaptureFiles } from "../internal/capture-journal/readOwnedCaptureFiles";
import { readCaptureComparison } from "../internal/capture-stills/readCaptureComparison";
import { readCaptureWorldRoot } from "../internal/capture-stills/readCaptureWorldRoot";
import { readRetainedCaptureFrames } from "../internal/capture-stills/readRetainedCaptureFrames";

/** Admit stored capture journals and expose the evidence their readers can use. */
export namespace AutoMovieEngineCaptureRecord {
  /** Check whether a stored name addresses one file in the capture folder. */
  export function isFileName(value: unknown): value is string {
    return isCaptureFileName(value);
  }

  /** Read locally owned filenames from a running or complete capture journal. */
  export function ownedFiles(value: unknown): readonly string[] | null {
    return readOwnedCaptureFiles(value);
  }

  /**
   * Read the picks a drawn row records: what lies under each point the capture
   * request asked, in the request's order.
   *
   * @param value A drawn row's parsed `picks` member.
   * @returns The picks, or null when the value is not an array of picks, each
   *   with its point, its hits nearest first and the paths it skipped.
   */
  export function picks(value: unknown): IAutoMovieInspectionPick[] | null {
    return readCapturePicks(value);
  }

  /**
   * Read a complete round with comparable cells, any valid retained source
   * trails, and any recorded audit. A legacy row can omit the trails.
   */
  export function comparison(
    value: unknown,
  ): IAutoMovieCaptureRecord.IComparison | null {
    return readCaptureComparison(value);
  }

  /**
   * Read the still addresses and source clock of a complete capture record.
   *
   * A legacy journal without sheets or a diagnostic audit still qualifies when
   * it names its subject and drawn cells. Returns null for a record that is not
   * complete or lacks a subject name or rows.
   *
   * @param value Parsed bytes of a capture record.
   * @returns The retained stills and source, or null.
   */
  export function retainedFrames(value: unknown): IRetainedFrames | null {
    return readRetainedCaptureFrames(value);
  }

  /** The stills of a complete capture and the source that produced them. */
  export interface IRetainedFrames {
    /** Recorded subject name. */
    readonly subject: string;

    /** Every drawn cell, in record order. */
    readonly stills: readonly IRetainedStill[];

    /** A drawn subject or a decoded video with its clock. */
    readonly source: IRetainedSource;
  }

  /** One drawn cell's address, camera and stored file. */
  export interface IRetainedStill
    extends IAutoMovieCaptureRecord.IObservedCellAddress {
    /** Recorded camera JSON, or null when absent. */
    readonly camera: string | null;

    /** Plain stored still name, or null when the row names none. */
    readonly file: string | null;

    /** SHA-256 of the stored still's bytes, when recorded. */
    readonly fileSha256?: string;
  }

  /** Where the retained stills came from. */
  export type IRetainedSource = IDrawnSource | IVideoSource;

  /** Stills drawn from a subject. */
  export interface IDrawnSource {
    /** Selects a drawn subject. */
    readonly type: "drawn";
  }

  /** Stills decoded from a video file. */
  export interface IVideoSource {
    /** Selects a decoded video. */
    readonly type: "video";

    /** The decoder's presentation clock, or why it is unusable. */
    readonly clock: IRetainedVideoClock;
  }

  /** An exact decoder clock or the reason none is available. */
  export type IRetainedVideoClock = IAutoMovieResult<IExactClock, IAutoMovieCaptureClockError, IUnusableClock>;

  /** Presentation timestamps bound to one file and stream. */
  export interface IExactClock {
    /** The extraction recorded every selected frame's ticks. */
    readonly type: "exact";

    /** SHA-256 of the decoded file. */
    readonly fileSha256: string;

    /** Absolute decoded stream index. */
    readonly streamIndex: number;

    /** Timestamp of each native frame index. */
    readonly times: ReadonlyMap<
      number,
      IAutoMovieDeliveryContentAudit.ITimestamp
    >;
  }

  /** A decoded record whose clock cannot address its frames. */
  export interface IUnusableClock {
    /** No exact clock is available. */
    readonly type: "unusable";

    /** The clock is absent, or names an invalid or repeated frame. */
    readonly reason: "missing" | "invalid-frame";
  }

  /**
   * Read a complete capture record for a retained world-root comparison.
   *
   * @param value Parsed bytes of a capture record.
   * @returns The subject clock, rows, files, measured root and played cue, or
   *   null when the record is not a complete comparable round.
   */
  export function worldRoot(
    value: unknown,
  ): IAutoMovieRetainedWorldRootComparison.IAdmittedRecord | null {
    return readCaptureWorldRoot(value);
  }

  /**
   * Read diagnostic evidence from a complete round. Older observations can omit
   * sheet layout and audit counters; they still need usable cell clocks,
   * coverage, findings, and still identities. Coverage can retain the paths and
   * static or swept basis the checker supplied. Drawn rows can carry
   * source-backed motion trail segments with aligned clocks and positions.
   * Malformed retained trails make the record unreadable. Hash and scope
   * verification are the consumer's responsibility.
   */
  export function observe(
    value: unknown,
  ): IAutoMovieResult<IAutoMovieCaptureRecord.IObserved, IAutoMovieCaptureObservationError, null> {
    return readCaptureObservation(value);
  }
}
