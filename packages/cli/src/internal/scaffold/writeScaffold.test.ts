import { type IAutoMovieTemplateScaffoldProps, AutoMovieTemplateScaffold } from "@automovie/template";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import { renderScaffoldNextSteps } from "./renderScaffoldNextSteps";
import { writeScaffold } from "./writeScaffold";

const PRODUCTION: IAutoMovieTemplateScaffoldProps = { kind: "production", name: "demo-film" };

describe("writeScaffold", () => {
  test("writes every scaffold file into a missing directory and reports them in code-unit order before the next steps", () => {
    withRoot((root: string): void => {
      const directory: string = path.join(root, "film");
      const files: Record<string, string> = AutoMovieTemplateScaffold.create(PRODUCTION);
      const report: string = writeScaffold(directory, PRODUCTION, false);
      for (const [relative, content] of Object.entries(files))
        assert.equal(fs.readFileSync(path.join(directory, relative), "utf8"), content, relative);
      // The scaffold lists a folder's shared skill pages before its own pages;
      // the report lists every path in one order.
      const listed: string = Object.keys(files)
        .sort()
        .map((relative: string): string => `  ${relative}`)
        .join("\n");
      assert.equal(
        report,
        `Scaffolded ${Object.keys(files).length} files into ${directory}\n\n${listed}` +
          renderScaffoldNextSteps(directory, "production", false),
      );
      assert.ok(
        report.includes(
          "  2. Run pnpm run dev and open the address it prints to play the films; a new production has only the empty starter film.\n",
        ),
      );
    });
  });

  test("refuses a nonempty directory without force and writes nothing", () => {
    withRoot((root: string): void => {
      fs.writeFileSync(path.join(root, "notes.txt"), "mine");
      assert.throws(() => writeScaffold(root, PRODUCTION, false), /is not empty; pass --force/u);
      assert.deepEqual(fs.readdirSync(root), ["notes.txt"]);
    });
  });

  test("with force replaces the shipped instructions, removes those this version no longer ships and keeps every other existing file", () => {
    withRoot((root: string): void => {
      const files: Record<string, string> = AutoMovieTemplateScaffold.create(PRODUCTION);
      const relatives: string[] = Object.keys(files);
      const instruction: string | undefined = relatives.find((relative: string): boolean =>
        AutoMovieTemplateScaffold.isInstruction(relative),
      );
      const owned: string | undefined = relatives.find(
        (relative: string): boolean =>
          AutoMovieTemplateScaffold.isInstruction(relative) === false && relative !== "pnpm-workspace.yaml",
      );
      assert.ok(instruction !== undefined && owned !== undefined);
      // A page an earlier version shipped, alone in its folder.
      const retired: string = ".agents/skills/retired/page.md";
      assert.equal(retired in files, false);
      for (const relative of [instruction, owned, retired, "notes.txt"]) {
        fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
        fs.writeFileSync(path.join(root, relative), "edited");
      }

      const report: string = writeScaffold(root, PRODUCTION, true);
      assert.equal(fs.readFileSync(path.join(root, instruction), "utf8"), files[instruction]);
      assert.equal(fs.readFileSync(path.join(root, owned), "utf8"), "edited");
      assert.equal(fs.readFileSync(path.join(root, "notes.txt"), "utf8"), "edited");
      assert.equal(fs.existsSync(path.join(root, ".agents/skills/retired")), false);
      assert.ok(report.includes(`Scaffolded ${relatives.length - 1} files into ${root}\n\n`));
      assert.ok(report.includes(`\n\nKept 1 existing project file\n\n  ${owned}`));
      assert.ok(report.includes(`\n\nRemoved 1 instruction file this version no longer ships\n\n  ${retired}\n`));
      // An update keeps the production's repository and films.
      assert.ok(report.endsWith(renderScaffoldNextSteps(root, "production", true)));
      assert.equal(report.includes("git init"), false);
      assert.equal(report.includes("a new production has only the empty starter film"), false);
    });
  });

  test("with force lists the removed instructions in code-unit order whatever the locale", () => {
    withRoot((root: string): void => {
      // A locale order puts `a.md` first; code units put the capital first.
      const retired: string[] = [".agents/skills/retired/a.md", ".agents/skills/retired/B.md"];
      for (const relative of retired) {
        fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
        fs.writeFileSync(path.join(root, relative), "edited");
      }

      const report: string = writeScaffold(root, PRODUCTION, true);
      assert.ok(
        report.includes(
          "\n\nRemoved 2 instruction files this version no longer ships\n\n" +
            "  .agents/skills/retired/B.md\n  .agents/skills/retired/a.md\n",
        ),
      );
    });
  });

  test("with force removes nothing from a workspace production, which ships no instructions", () => {
    withRoot((root: string): void => {
      const props: IAutoMovieTemplateScaffoldProps = { kind: "workspace-production", name: "demo-film" };
      const local: string = path.join(root, ".agents", "skills", "notes.md");
      fs.mkdirSync(path.dirname(local), { recursive: true });
      fs.writeFileSync(local, "mine");

      const report: string = writeScaffold(root, props, true);
      assert.equal(fs.readFileSync(local, "utf8"), "mine");
      assert.equal(report.includes("Removed"), false);
    });
  });

  test("with force completes an existing workspace file's catalogs and lists it as written", () => {
    withRoot((root: string): void => {
      const props: IAutoMovieTemplateScaffoldProps = { kind: "workspace", name: "demo-workspace" };
      const file: string = path.join(root, "pnpm-workspace.yaml");
      const source: string = "packages:\n  - movies/*/*\n";
      fs.writeFileSync(file, source);

      const report: string = writeScaffold(root, props, true);
      assert.equal(
        fs.readFileSync(file, "utf8"),
        AutoMovieTemplateScaffold.renderWorkspace({ type: "complete", directory: root, source }),
      );
      assert.ok(report.includes("\n  pnpm-workspace.yaml"));
      assert.equal(report.includes("Kept"), false);
    });
  });
});

function withRoot(run: (root: string) => void): void {
  const root: string = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "automovie-scaffold-")));
  try {
    run(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
