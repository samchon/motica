import * as fs from "node:fs";
import * as path from "node:path";

import type { IAutoMovieTemplateScaffoldProps } from "../../scaffold/IAutoMovieTemplateScaffoldProps";
import { SCAFFOLD_PACKAGE_ROOT } from "./SCAFFOLD_PACKAGE_ROOT";
import { assertScaffoldProjectName } from "./assertScaffoldProjectName";
import { listFiles } from "./listFiles";
import { removeMarkdownReferences } from "./removeMarkdownReferences";
import { renderScaffoldWorkspace } from "./renderScaffoldWorkspace";
import { sharedSkillPath } from "./sharedSkillPath";

/** Assemble the shipped scaffold texts for the requested installation. */
export function createScaffold(
  props: IAutoMovieTemplateScaffoldProps,
  packageRoot: string = SCAFFOLD_PACKAGE_ROOT,
): Record<string, string> {
  const name: string = assertScaffoldProjectName(props.name);
  const skills: string =
    props.kind === "workspace-production"
      ? "../../../.agents/skills"
      : ".agents/skills";
  const files: Record<string, string> = Object.create(null) as Record<
    string,
    string
  >;
  function add(relative: string, content: string): void {
    if (relative in files)
      throw new Error(`scaffold sources collide at "${relative}"`);
    files[relative] = content
      .replaceAll("\r\n", "\n")
      .replaceAll(/\{\{(?:name|skills)\}\}/gu, (token: string): string =>
        token === "{{name}}" ? name : skills,
      );
  }

  if (props.kind !== "workspace-production")
    readLayer(packageRoot, "instructions", add);
  readLayer(
    packageRoot,
    props.kind === "workspace" ? "workspace" : "production",
    add,
  );
  if (props.kind !== "workspace-production")
    add(
      "pnpm-workspace.yaml",
      renderScaffoldWorkspace({ type: "create", kind: props.kind }, packageRoot),
    );
  if (props.kind !== "workspace")
    add(
      "evidence.config.ts",
      renderEvidenceConfig(props.kind === "workspace-production"),
    );
  return files;
}

/**
 * Pass every file of one scaffold layer to `add`, expanding shared-skill
 * placeholders and renaming the root `_gitignore`.
 */
function readLayer(
  packageRoot: string,
  layer: "instructions" | "production" | "workspace",
  add: (relative: string, content: string) => void,
): void {
  const root: string = path.join(packageRoot, "scaffold", layer);

  /**
   * Read a layer file, without the authored `@reference` notes of instruction
   * Markdown.
   */
  function read(file: string): string {
    const text: string = fs.readFileSync(file, "utf8");
    return layer === "instructions" && file.endsWith(".md")
      ? removeMarkdownReferences(text)
      : text;
  }

  for (const relative of listFiles(root)) {
    const shared: string | null = sharedSkillPath(relative);
    if (shared === null) {
      add(
        relative === "_gitignore" ? ".gitignore" : toPosix(relative),
        read(path.join(root, relative)),
      );
      continue;
    }
    const item: string = path.join(packageRoot, "generated", "skills", shared);
    const target: string = `.agents/skills/${shared}`;
    if (fs.statSync(item).isDirectory())
      for (const file of listFiles(item))
        add(`${target}/${toPosix(file)}`, read(path.join(item, file)));
    else add(target, read(item));
  }
}

/**
 * The `evidence.config.ts` of a production, reading its own skills or, inside a
 * workspace, the root's.
 */
function renderEvidenceConfig(workspace: boolean): string {
  return [
    `import { AutoMovieEvidenceConfig } from "@automovie/evidence";`,
    ``,
    workspace
      ? `/** The default project checks source and tests without selecting a narrative, against the workspace root's skills. */`
      : `/** The default project checks source and tests without selecting a narrative. */`,
    `export default AutoMovieEvidenceConfig.create({`,
    `  location: import.meta.dirname,`,
    ...(workspace ? [`  skills: "../../../.agents/skills",`] : []),
    `});`,
    ``,
  ].join("\n");
}

/**
 * Spell a platform-relative path with the forward slashes scaffold keys use.
 */
function toPosix(relative: string): string {
  return relative.split(path.sep).join("/");
}
