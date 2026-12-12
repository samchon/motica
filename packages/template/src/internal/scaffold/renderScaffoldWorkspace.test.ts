import assert from "node:assert/strict";
import { describe, test } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parse } from "yaml";

import { renderScaffoldWorkspace } from "./renderScaffoldWorkspace";

describe("renderScaffoldWorkspace", (): void => {
  /**
   * Run `body` on a fresh package root at version 1.2.3 whose generated
   * settings list the engine and motions SDK packages, a default catalog and
   * one build policy, then remove it.
   */
  function withPackage(body: (root: string) => void): void {
    const root: string = fs.mkdtempSync(
      path.join(os.tmpdir(), "automovie-render-workspace-"),
    );
    try {
      write(root, "package.json", { name: "@automovie/template", version: "1.2.3" });
      write(root, "generated/pnpm-workspace.json", {
        automovie: ["@automovie/engine", "@automovie/motions"],
        catalogs: { default: { yaml: "^2.0.0" } },
        allowBuilds: { esbuild: true },
      });
      body(root);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }

  function write(root: string, file: string, value: object): void {
    const full: string = path.join(root, ...file.split("/"));
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, JSON.stringify(value));
  }

  /** The settings a rendered workspace file parses to. */
  interface IWorkspace {
    packages?: string[];
    catalogs: Record<string, Record<string, string>>;
    allowBuilds?: Record<string, boolean>;
  }

  const catalogs: IWorkspace["catalogs"] = {
    automovie: {
      "@automovie/engine": "^1.2.3",
      "@automovie/motions": "^1.2.3",
    },
    default: { yaml: "^2.0.0" },
  };

  test("creates a production's catalogs at the package version, without workspace packages", (): void => {
    withPackage((root: string): void => {
      const expected: IWorkspace = { catalogs, allowBuilds: { esbuild: true } };
      assert.deepEqual(
        parse(renderScaffoldWorkspace({ type: "create", kind: "production" }, root)),
        expected,
      );
    });
  });

  test("creates a workspace root listing its member folders", (): void => {
    withPackage((root: string): void => {
      const expected: IWorkspace = {
        packages: ["movies/shorts/*", "movies/series/*", "packages/*"],
        catalogs,
        allowBuilds: { esbuild: true },
      };
      assert.deepEqual(
        parse(renderScaffoldWorkspace({ type: "create", kind: "workspace" }, root)),
        expected,
      );
    });
  });

  test("completes missing catalog entries, linking an SDK package found beside a linked one", (): void => {
    withPackage((root: string): void => {
      const directory: string = path.join(root, "film");
      // The engine is linked from ../sdk/engine; motions sits beside it, so it
      // is linked too. The default catalog's yaml is missing and takes its range.
      write(root, "sdk/motions/package.json", { name: "@automovie/motions" });
      const source: string = [
        "catalogs:",
        "  automovie:",
        "    \"@automovie/engine\": link:../sdk/engine",
        "",
      ].join("\n");
      const expected: IWorkspace = {
        catalogs: {
          automovie: {
            "@automovie/engine": "link:../sdk/engine",
            "@automovie/motions": "link:../sdk/motions",
          },
          default: { yaml: "^2.0.0" },
        },
      };
      assert.deepEqual(
        parse(renderScaffoldWorkspace({ type: "complete", directory, source }, root)),
        expected,
      );
    });
  });

  test("takes the catalog range when the sibling folder names another package", (): void => {
    withPackage((root: string): void => {
      write(root, "sdk/motions/package.json", { name: "@someone/motions" });
      const source: string = [
        "catalogs:",
        "  automovie:",
        "    \"@automovie/engine\": link:../sdk/engine",
        "  default:",
        "    yaml: ^2.0.0",
        "",
      ].join("\n");
      assert.deepEqual(
        parse(
          renderScaffoldWorkspace(
            { type: "complete", directory: path.join(root, "film"), source },
            root,
          ),
        ),
        {
          catalogs: {
            automovie: {
              "@automovie/engine": "link:../sdk/engine",
              "@automovie/motions": "^1.2.3",
            },
            default: { yaml: "^2.0.0" },
          },
        },
      );
    });
  });
});
