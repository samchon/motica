import * as fs from "node:fs";
import * as path from "node:path";

/**
 * The capture command an inspector page offers to copy: the CLI build beside
 * the inspect command run by this Node when it is installed, else the
 * `automovie` bin, with the session's module and props.
 */
export function planInspectCaptureCommand(props: {
  /** The folder of the running inspect command, `<cli>/lib/inspect` once built. */
  inspectDirectory: string;
  module: string;
  props: string | null;
}): [string, ...string[]] {
  const executable: string = path.resolve(
    props.inspectDirectory,
    "../../lib/bin.js",
  );
  const [command, ...launch]: readonly [string, ...string[]] = fs.existsSync(
    executable,
  )
    ? [process.execPath, executable]
    : ["automovie"];
  return [
    command,
    ...launch,
    "capture",
    `--module=${props.module}`,
    ...(props.props === null ? [] : [`--props=${props.props}`]),
  ];
}
