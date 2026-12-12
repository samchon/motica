import { AutoMovieTemplateScaffold } from "@automovie/template";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  API,
  ModifierFlags,
  type Checker,
  type Project,
  type Snapshot,
  type Symbol as ExportedSymbol,
  SymbolFlags,
} from "typescript/unstable/sync";

import { repositoryRoot } from "../../internal/evidence/repositoryRoot";

/** An SDK name as the instructions cite it, with its member path. */
const CITATION: RegExp = /\bI?AutoMovie[A-Z]\w*(?:\.\w+)*/g;

interface IPublishedDeclaration {
  symbol: ExportedSymbol;
  checker: Checker;
}

/**
 * Every SDK name the scaffold's installed instructions cite resolves to a
 * public declaration of a package under `packages/`.
 *
 * The template depends on no SDK package, so only a check that reads the
 * installed text beside every package's source can see a citation an SDK
 * rename left stale (#5032 shipped one).
 *
 * Scenarios:
 *
 * 1. The instruction files `AutoMovieTemplateScaffold.create` installs for a
 *    production, a workspace root and a workspace member cite owners and
 *    `Owner.member` paths.
 * 2. Each cited owner resolves from a package's entry point to a declaration
 *    outside `internal/`. The cited first member belongs to that owner.
 * 3. The same check reports a cited owner and a cited first member once
 *    renamed, so it cannot pass by reading nothing.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the installed files read, the owner and first-member rules, and the renamed citations that must fail.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the instruction files through the public `AutoMovieTemplateScaffold.create` and reads every package's source files as a production's author meets them.
 * @evidence contracts/development/testing.md#independent-expectations Expects every citation to resolve, each failure named with its file, and a renamed owner and member to be reported.
 */
export async function test_integration_template_instructions_cite_public_names(): Promise<void> {
  const cited: Map<string, string> = citedNames();
  const root: string = repositoryRoot();
  const packages: string = path.join(root, "packages");
  const entries: string[] = publishedEntries(packages);
  const config: string = path.join(root, "test", "tsconfig.json");
  const api: API = new API({ cwd: root });
  try {
    const snapshot: Snapshot = api.updateSnapshot({ openProjects: [config] });
    try {
      const project: Project | undefined = snapshot.getProject(config);
      assert.ok(project, `TypeScript did not open ${config}`);
      const additional: string[] = entries.filter((entry) => project.program.getSourceFile(entry) === undefined);
      const subpaths: Snapshot | undefined = additional.length === 0
        ? undefined : api.updateSnapshot({ openFiles: additional });
      try {
        const index: Map<string, IPublishedDeclaration[]> =
          publicDeclarations(project, subpaths, packages, entries);
        const failures: string[] = [];
        for (const [name, file] of cited) {
          const reason: string | null = unresolved(name, index);
          if (reason !== null) failures.push(`${name} (${file}): ${reason}`);
        }
        assert.deepEqual(failures, []);

        const sample: string | undefined = [...cited.keys()].find(
          (name: string): boolean => name.includes("."),
        );
        assert.ok(sample !== undefined, "the instructions cite no Owner.member path");
        const [owner, member] = sample.split(".") as [string, string];
        assert.notEqual(unresolved(`${owner}Renamed.${member}`, index), null);
        assert.notEqual(unresolved(`${owner}.${member}Renamed`, index), null);
      } finally {
        subpaths?.dispose();
      }
    } finally {
      snapshot.dispose();
    }
  } finally {
    api.close();
  }
}

/**
 * Collect the SDK names the installed instructions cite.
 *
 * A workspace member reads its skills from the workspace root, so the root's
 * instructions are read beside the member's own.
 *
 * @returns Each cited `I?AutoMovie<Name>(.member)*` text, keyed to the first
 *   instruction file citing it as `<kind>:<path>`.
 */
function citedNames(): Map<string, string> {
  const cited: Map<string, string> = new Map();
  for (const kind of ["production", "workspace", "workspace-production"] as const) {
    const files: Record<string, string> = AutoMovieTemplateScaffold.create({
      kind,
      name: "instructions",
    });
    for (const [file, text] of Object.entries(files)) {
      if (!AutoMovieTemplateScaffold.isInstruction(file)) continue;
      for (const match of text.matchAll(CITATION))
        if (!cited.has(match[0])) cited.set(match[0], `${kind}:${file}`);
    }
  }
  assert.ok(cited.size !== 0, "the instructions cite no SDK name");
  return cited;
}

/**
 * Index the source declarations that the package entry points export.
 *
 * @param test The main program, which already loads most published entries.
 * @param subpaths Programs owning entries that the test program did not load.
 * @param packages The repository's `packages/` folder.
 * @param entries The source file behind each published declaration entry.
 * @returns The public symbols under each exported name.
 */
function publicDeclarations(
  test: Project,
  subpaths: Snapshot | undefined,
  packages: string,
  entries: readonly string[],
): Map<string, IPublishedDeclaration[]> {
  const index: Map<string, IPublishedDeclaration[]> = new Map();
  for (const entry of entries) {
    const project: Project | undefined = test.program.getSourceFile(entry) === undefined
      ? subpaths?.getDefaultProjectForFile(entry)
      : test;
    assert.ok(project, `TypeScript did not open ${entry}`);
    const source: ReturnType<Project["program"]["getSourceFile"]> =
      project.program.getSourceFile(entry);
    assert.ok(source, `${entry} is missing from the test program`);
    const root: ExportedSymbol | undefined = project.checker.getSymbolAtLocation(source);
    assert.ok(root, `${entry} has no module symbol`);
    for (const exported of project.checker.getExportsOfModule(root)) {
      if (!/^I?AutoMovie[A-Z]/.test(exported.name)) continue;
      const declaration: ExportedSymbol = (exported.flags & SymbolFlags.Alias) === 0
        ? exported
        : project.checker.getAliasedSymbol(exported);
      if (!declaration.declarations.some(({ path: sourcePath }): boolean => {
        const relative: string[] = path.relative(packages, sourcePath).split(path.sep);
        return relative[1] === "src" && !relative.includes("internal");
      })) continue;
      const declarations: IPublishedDeclaration[] = index.get(exported.name) ?? [];
      declarations.push({ symbol: declaration, checker: project.checker });
      index.set(exported.name, declarations);
    }
  }
  return index;
}

/** Resolve the published type exports to their authoring files. */
function publishedEntries(packages: string): string[] {
  const entries: Set<string> = new Set();
  for (const name of fs.readdirSync(packages)) {
    const directory: string = path.join(packages, name);
    const file: string = path.join(directory, "package.json");
    if (!fs.existsSync(file)) continue;
    const manifest: {
      private?: boolean;
      publishConfig?: {
        exports?: Record<string, string | { types?: string }>;
      };
    } = JSON.parse(fs.readFileSync(file, "utf8"));
    if (manifest.private === true) continue;
    for (const target of Object.values(manifest.publishConfig?.exports ?? {})) {
      if (typeof target === "string" || target.types === undefined) continue;
      const match: RegExpExecArray | null = /^\.\/lib\/(.+)\.d\.ts$/.exec(target.types);
      assert.ok(match, `${name} publishes an unknown declaration path ${target.types}`);
      const stem: string = path.join(directory, "src", match[1]!);
      const source: string | undefined = [".ts", ".tsx"].map((suffix) =>
        stem + suffix,
      ).find((filename) => fs.existsSync(filename));
      assert.ok(source, `${target.types} has no source entry in ${name}`);
      entries.add(source);
    }
  }
  assert.ok(entries.size > 0, "no published type entries were found");
  return [...entries];
}

/**
 * Tell why a cited name does not resolve.
 *
 * @param name The cited `Owner` or `Owner.member(.more)*` text.
 * @param index The exported declarations by name.
 * @returns `null` when the owner and cited first member resolve.
 */
function unresolved(
  name: string,
  index: ReadonlyMap<string, readonly IPublishedDeclaration[]>,
): string | null {
  const [owner, member] = name.split(".") as [string, string | undefined];
  const symbols: IPublishedDeclaration[] = (index.get(owner) ?? []).filter(
    ({ symbol, checker }): boolean => !checker.getJsDocTagsOfSymbol(symbol)
      .some((tag) => tag.name === "internal"),
  );
  if (symbols.length === 0) return `no package exports ${owner} outside internal/`;
  if (member === undefined) return null;
  for (const { symbol, checker } of symbols) {
    const types = [checker.getTypeOfSymbol(symbol)];
    if ((symbol.flags & SymbolFlags.Type) !== 0)
      types.push(checker.getDeclaredTypeOfSymbol(symbol));
    const candidates: (ExportedSymbol | undefined)[] = [
      checker.getMemberInModuleExports(symbol, member),
      ...types.map((type) => type === undefined ? undefined : checker.getPropertyOfType(type, member)),
    ];
    for (const property of candidates) {
      if (property === undefined ||
          checker.getJsDocTagsOfSymbol(property).some((tag) => tag.name === "internal"))
        continue;
      if (property.declarations.some((declaration): boolean => {
        if (!symbol.declarations.some(({ path: ownerPath }): boolean => ownerPath === declaration.path))
          return false;
        const node = declaration.resolve();
        return node !== undefined && (!("modifierFlags" in node) ||
          typeof node.modifierFlags !== "number" ||
          (node.modifierFlags & ModifierFlags.NonPublicAccessibilityModifier) === 0);
      })) return null;
    }
  }
  return `${owner} has no public member ${member}`;
}
