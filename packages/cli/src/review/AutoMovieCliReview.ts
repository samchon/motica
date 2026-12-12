import { REVIEW_OPTIONS } from "../internal/review/REVIEW_OPTIONS";
import { readReviewObservation } from "../internal/review/readReviewObservation";
import { readReviewOptions } from "../internal/review/readReviewOptions";
import { recordReviewPlayback } from "../internal/review/recordReviewPlayback";
import { reviewPublishedFile } from "../internal/review/reviewPublishedFile";
import { runReviewCommand } from "../internal/review/runReviewCommand";
import type { AutoMovieCliReviewTypes } from "./AutoMovieCliReviewTypes";
import type { IAutoMovieCliReviewObservation } from "./IAutoMovieCliReviewObservation";

/** Public operations for inspector playback and file-bound review receipts. */
export namespace AutoMovieCliReview {
  /**
   * Command options admitted by `readOptions`, written `--<name>`; the
   * command takes no other.
   */
  export const OPTIONS: readonly string[] = REVIEW_OPTIONS;

  /** Admit exactly one inspector recording or file-bound review request. */
  export function readOptions(
    values: ReadonlyMap<string, string>,
  ): AutoMovieCliReviewTypes.Options {
    return readReviewOptions(values);
  }

  /** Run the `automovie review` command. */
  export async function review(
    props: AutoMovieCliReviewTypes.ReviewProps,
  ): Promise<number> {
    return runReviewCommand(props);
  }

  /**
   * Create, rebind or replay a review receipt for a published file.
   *
   * Point picks draw a single current-source frame. The receipt records the
   * capture path and digest. A pick needs an instant, a subject module and
   * valid points before any receipt is written.
   *
   * @param props The operation, the production root, the environment and an
   *   optional pick capture.
   * @returns The receipt written, or the replayed one.
   */
  export async function reviewFile(
    props: AutoMovieCliReviewTypes.ReviewFileProps,
  ): Promise<IAutoMovieCliReviewObservation> {
    return reviewPublishedFile(props);
  }

  /** Record real-time playback of an inspector page. */
  export async function recordPlayback(
    props: AutoMovieCliReviewTypes.PlaybackProps,
  ): Promise<AutoMovieCliReviewTypes.PlaybackRecord> {
    return recordReviewPlayback(props);
  }

  /** Admit one stored review receipt and its selected scope. */
  export function readObservation(
    value: unknown,
  ): IAutoMovieCliReviewObservation {
    return readReviewObservation(value);
  }
}
