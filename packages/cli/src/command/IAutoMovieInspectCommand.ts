/** Serve the inspector page for a production or package subject module. */
export interface IAutoMovieInspectCommand {
  /** Select the inspector option reader and server. */
  command: "inspect";

  /** Remaining tokens in order. Inspect validates them during execution. */
  args: string[];
}
