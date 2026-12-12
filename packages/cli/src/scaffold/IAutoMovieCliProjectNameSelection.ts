/** Inputs used to choose a project name for a `create` or `add` request. */
export interface IAutoMovieCliProjectNameSelection {
  /** Target directory, absolute or relative to `cwd`. */
  directory: string;

  /** The working directory the target resolves against. */
  cwd: string;

  /** The typed `--name`, if any. */
  name?: string;
}
