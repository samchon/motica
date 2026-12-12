import { type IAutoMovieTemplateScaffoldProps } from "@automovie/template";

const GUIDE: string = "https://automovie.dev/docs/first-film/";

/**
 * Describe how to use the installed scaffold. A target that already held the
 * scaffold was updated in place, so it already has its repository and its
 * films, and the steps for a new folder (`git init`, the starter note) are
 * left out.
 *
 * @param directory The target folder.
 * @param kind The scaffold installed.
 * @param installed Whether the target already held any of the scaffold's
 *   project files, which a reinstall keeps.
 * @returns The text printed after the written, kept and removed files.
 */
export function renderScaffoldNextSteps(
  directory: string,
  kind: IAutoMovieTemplateScaffoldProps["kind"],
  installed: boolean,
): string {
  const install: string = installed
    ? "Run pnpm install."
    : "Run pnpm install, then git init.";
  if (kind === "workspace")
    return (
      `\n\nNext (from ${directory}):\n` +
      `  1. ${install}\n` +
      `  2. Add a film with pnpm automovie add shorts/<name> or series/<name>, then run pnpm install again.\n` +
      `  3. Open this folder in your coding agent and tell it the film you want.\n` +
      `\nThe guide: ${GUIDE}\n`
    );
  if (kind === "workspace-production")
    return (
      `\n\nNext:\n` +
      `  1. Run pnpm install at the workspace root to link the production.\n` +
      `  2. Run pnpm run dev in ${directory} and open the address it prints to play its films.\n` +
      `  3. Tell your coding agent, opened at the workspace root, the film you want in ${directory}.\n` +
      `\nThe guide: ${GUIDE}\n`
    );
  return (
    `\n\nNext (from ${directory}):\n` +
    `  1. ${install}\n` +
    `  2. Run pnpm run dev and open the address it prints to play the films${installed ? "" : "; a new production has only the empty starter film"}.\n` +
    `  3. Open this folder in your coding agent and tell it the film you want.\n` +
    `\nThe guide: ${GUIDE}\n`
  );
}
