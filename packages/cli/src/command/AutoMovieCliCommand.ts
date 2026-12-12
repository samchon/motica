import { readCliArguments } from "../internal/command/readCliArguments";
import { runCliCommand } from "../internal/command/runCliCommand";
import type { AutoMovieCommand } from "./AutoMovieCommand";

/** Parse and run the installed `automovie` command. */
export namespace AutoMovieCliCommand {
  /**
   * Parse command tokens after the executable and script.
   *
   * An empty list requests help. A version flag must stand alone. A help
   * flag stands alone or follows a command name as its only argument.
   * `create` accepts one directory and `add` accepts one `shorts/` or
   * `series/` target. Options may precede or follow the target and may occur
   * once each. A name must be nonblank and cannot start with `-`.
   *
   * The scaffold validates the chosen name during execution. Production
   * commands receive the remaining tokens in order.
   *
   * @param args Command tokens without the executable and script.
   * @returns A request discriminated by its command.
   * @throws For an unknown command, excess standalone flags or invalid
   * scaffold arguments.
   */
  export function readArguments(
    args: readonly string[],
  ): AutoMovieCommand {
    return readCliArguments(args);
  }

  /**
   * Dispatch a complete process argument vector and report its exit status.
   *
   * Create and add resolve their targets from the working directory. A failed
   * write can leave earlier files and catalog changes in place. With
   * `--force`, the installed instructions replace `AGENTS.md` and `.agents/`,
   * whose files this version no longer ships are removed, and every other
   * existing file stays.
   *
   * @param argv Full process vector starting with the executable and script.
   * @returns 0 on success and 1 on a reported command failure.
   * @throws If formatting a failure or writing its report throws, the returned
   *   promise rejects.
   */
  export async function run(argv: readonly string[]): Promise<number> {
    return runCliCommand(argv, __dirname, process.cwd());
  }
}
