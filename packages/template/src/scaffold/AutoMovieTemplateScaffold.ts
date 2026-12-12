import { assertScaffoldProjectName } from "../internal/scaffold/assertScaffoldProjectName";
import { createScaffold } from "../internal/scaffold/createScaffold";
import { isScaffoldInstruction } from "../internal/scaffold/isScaffoldInstruction";
import { renderScaffoldWorkspace } from "../internal/scaffold/renderScaffoldWorkspace";
import type { IAutoMovieTemplateScaffoldProps } from "./IAutoMovieTemplateScaffoldProps";
import type { IAutoMovieTemplateWorkspaceRequest } from "./IAutoMovieTemplateWorkspaceRequest";

/** Prepare the files and workspace settings used by the AutoMovie creator. */
export namespace AutoMovieTemplateScaffold {
  /**
   * Assemble the files for one AutoMovie installation.
   *
   * Standalone productions receive local skills, catalogs and Evidence setup.
   * Workspace roots receive shared skills and member catalogs. Workspace
   * productions receive their project files and read skills from the root.
   *
   * @param props The installation kind and name.
   * @returns UTF-8 text keyed by path relative to the installation. Paths use
   *   forward slashes. The caller writes the files to disk.
   * @throws If the project name is refused, packaged inputs cannot be read, or
   *   two scaffold sources claim the same output path.
   */
  export function create(
    props: IAutoMovieTemplateScaffoldProps,
  ): Record<string, string> {
    return createScaffold(props);
  }

  /**
   * Tell whether AutoMovie owns a path `create` returns.
   *
   * AutoMovie owns only its shipped agent instructions: `AGENTS.md` and
   * everything under `.agents/`. An installer replaces them with the
   * installed version. Every other file, such as `package.json`,
   * `vite.config.ts`, `tsconfig.json`, `PROJECT.md` and source, belongs to
   * the project once written. An installer writes it only when it is missing
   * and never overwrites the project's copy.
   *
   * @param relative A key of the map `create` returns: relative to the
   *   installation, with forward slashes.
   * @returns True for AutoMovie's shipped instructions.
   */
  export function isInstruction(relative: string): boolean {
    return isScaffoldInstruction(relative);
  }

  /**
   * Render pnpm settings for a new installation or complete an existing file.
   *
   * A new workspace adds member globs. Both new layouts include the
   * `automovie` catalog for SDK packages, pnpm's default catalog for
   * third-party packages and the build policy of the scaffold's own
   * dependencies. For an existing file, add only missing catalog entries;
   * default-catalog entries go to a top-level `catalog` when the file keeps
   * its default catalog there, and to `catalogs.default` otherwise.
   * Compatible linked SDK siblings supply missing scoped entries when no
   * override owns them. Return the original text when every entry exists.
   *
   * @param input A `create` request for a new layout or a `complete` request
   *   with the existing YAML and its directory.
   * @returns Workspace YAML. The caller writes any changes.
   * @throws If required package data or a linked manifest cannot be read, or
   *   the existing YAML or a required mapping is invalid.
   */
  export function renderWorkspace(
    input: IAutoMovieTemplateWorkspaceRequest.Input,
  ): string {
    return renderScaffoldWorkspace(input);
  }

  /**
   * Trim a name and check the scaffold's directory-segment rules.
   *
   * @param name The supplied project or workspace name.
   * @returns The trimmed name.
   * @throws If the trimmed name is empty, is `.` or `..`, ends in a dot,
   *   contains a reserved path character or ASCII control character below
   *   U+0020, or starts with a reserved device name followed by a dot or the
   *   end of the name.
   */
  export function assertProjectName(name: string): string {
    return assertScaffoldProjectName(name);
  }
}
