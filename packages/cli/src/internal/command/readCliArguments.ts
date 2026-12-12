import type { AutoMovieCommand } from "../../command/AutoMovieCommand";
import { readScaffoldAddArguments } from "../scaffold/readScaffoldAddArguments";
import { readScaffoldCreateArguments } from "../scaffold/readScaffoldCreateArguments";

/** Route command tokens to their declared CLI input form. */
export function readCliArguments(
  args: readonly string[],
): AutoMovieCommand {
  if (args.length === 0) return { command: "help" };
  const [command, ...rest]: readonly string[] = args;
  if (command === "-h" || command === "--help")
    return standalone(command, rest, { command: "help" });
  if (command === "-v" || command === "--version")
    return standalone(command, rest, { command: "version" });
  // `automovie <command> --help` asks for the usage, as `git` and `npm` read
  // it; any other token after the flag keeps the command's own meaning.
  if (
    COMMANDS.has(command!) &&
    rest.length === 1 &&
    (rest[0] === "-h" || rest[0] === "--help")
  )
    return { command: "help" };
  if (command === "create") return readScaffoldCreateArguments(rest);
  if (command === "add") return readScaffoldAddArguments(rest);
  if (command === "capture") return { command: "capture", args: [...rest] };
  if (command === "inspect") return { command: "inspect", args: [...rest] };
  if (command === "render") return { command: "render", args: [...rest] };
  if (command === "review") return { command: "review", args: [...rest] };
  if (command === "check") return { command: "check", args: [...rest] };
  if (command === "physics") return { command: "physics", args: [...rest] };
  if (command === "candidate") return { command: "candidate", args: [...rest] };
  if (command === "test") return { command: "test", args: [...rest] };
  if (command === "build") return { command: "build", args: [...rest] };
  if (command === "motion-take")
    return { command: "motion-take", args: [...rest] };
  throw new Error(
    `Unknown command ${JSON.stringify(command)}. See automovie --help.`,
  );
}

/**
 * The command names that print the usage when `-h` or `--help` alone follows.
 */
const COMMANDS: ReadonlySet<string> = new Set([
  "create",
  "add",
  "capture",
  "inspect",
  "render",
  "review",
  "check",
  "physics",
  "candidate",
  "test",
  "build",
  "motion-take",
]);

/**
 * Admit a standalone flag only when no other argument follows it.
 */
function standalone(
  flag: string,
  rest: readonly string[],
  request: AutoMovieCommand,
): AutoMovieCommand {
  if (rest.length !== 0) throw new Error(`${flag} must be the only argument.`);
  return request;
}
