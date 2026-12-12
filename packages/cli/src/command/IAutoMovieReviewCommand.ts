/** Record inspector playback or write or reopen a file-bound review. */
export interface IAutoMovieReviewCommand {
  /** Select the review option reader. */
  command: "review";

  /** Remaining tokens in order. Review validates them during execution. */
  args: string[];
}
