import * as path from "node:path";

import type { IAutoMovieCliProjectNameSelection } from "../../scaffold/IAutoMovieCliProjectNameSelection";
import { deriveScaffoldProjectName } from "./deriveScaffoldProjectName";
import { readInstalledProjectName } from "./readInstalledProjectName";

/**
 * Choose a name when no prompt is needed: the typed `--name`, else the name of
 * a production already installed in the target, else one derived from a target
 * other than the working directory.
 *
 * @returns The name, or undefined when the terminal must be asked.
 */
export function selectScaffoldProjectName(
  props: IAutoMovieCliProjectNameSelection,
): string | undefined {
  if (props.name !== undefined) return props.name;
  const target: string = path.resolve(props.cwd, props.directory);
  const installed: string | undefined = readInstalledProjectName(target);
  if (installed !== undefined) return installed;
  if (target === path.resolve(props.cwd)) return undefined;
  return deriveScaffoldProjectName(target);
}
