/** Add a production to the workspace rooted at the current directory. */
export interface IAutoMovieAddCommand {
  /** Select the workspace production operation. */
  command: "add";

  /** First segment of the target. Selects `movies/shorts` or `movies/series`. */
  family: "shorts" | "series";

  /** One portable directory segment without surrounding spaces. */
  directory: string;

  /** Allow a nonempty target while preserving existing production files. */
  force: boolean;

  /**
   * Defaults to the name in the target's `package.json`, else the directory
   * name. The scaffold validates the chosen name.
   */
  name?: string;
}
