import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import type { AutoMovieCliProductionPageTypes } from "../../production/AutoMovieCliProductionPageTypes";
import { writeProductionModulePage } from "./writeProductionModulePage";

describe("writeProductionModulePage", () => {
  function withRoot(run: (root: string) => void): void {
    const root: string = fs.mkdtempSync(
      path.join(os.tmpdir(), "automovie-module-page-"),
    );
    try {
      fs.mkdirSync(path.join(root, "src"));
      fs.writeFileSync(path.join(root, "src", "index.ts"), "export {};\n");
      run(root);
    } finally {
      fs.rmSync(root, { recursive: true });
    }
  }

  function write(root: string): AutoMovieCliProductionPageTypes.WrittenPage {
    return writeProductionModulePage({
      root,
      module: path.join("src", "index.ts"),
      kind: "draw",
      title: "draw",
      body: "<main></main>",
      script: (specifier: string): string => `import ${JSON.stringify(specifier)};\n`,
    });
  }

  test("writes this run's page and script into the kind's folder, importing the module relative to it", () => {
    withRoot((root: string): void => {
      const page: AutoMovieCliProductionPageTypes.WrittenPage = write(root);
      assert.equal(
        page.folder,
        path.join(root, "node_modules", ".cache", "automovie", "draw"),
      );
      const name: string = page.entry.replace(/\.html$/u, "");
      assert.match(name, /^draw-\d+-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u);
      assert.equal(page.entryScript, `${name}.js`);
      assert.equal(
        fs.readFileSync(path.join(page.folder, page.entry), "utf8"),
        `<!doctype html>\n<html><head><meta charset="utf-8" /><title>draw</title></head><body><main></main><script type="module" src="./${name}.js"></script></body></html>\n`,
      );
      assert.equal(
        fs.readFileSync(path.join(page.folder, page.entryScript), "utf8"),
        'import "../../../../src/index.ts";\n',
      );
      assert.equal(page.configFile, false);
      assert.equal(page.publicDir, false);
      fs.writeFileSync(path.join(page.folder, "kept.txt"), "");
      page.remove();
      assert.deepEqual(fs.readdirSync(page.folder), ["kept.txt"]);
    });
  });

  test("finds the production's Vite configuration and public folder", () => {
    withRoot((root: string): void => {
      fs.writeFileSync(path.join(root, "vite.config.mts"), "export default {};\n");
      fs.writeFileSync(path.join(root, "vite.config.ts"), "export default {};\n");
      fs.mkdirSync(path.join(root, "public"));
      const page: AutoMovieCliProductionPageTypes.WrittenPage = write(root);
      assert.equal(page.configFile, path.join(root, "vite.config.ts"));
      assert.equal(page.publicDir, path.join(root, "public"));
      page.remove();
    });
  });

  test("keeps all draw pages written by one process independently removable", (): void => {
    withRoot((root: string): void => {
      const pages: AutoMovieCliProductionPageTypes.WrittenPage[] = Array.from(
        { length: 32 },
        (): AutoMovieCliProductionPageTypes.WrittenPage => write(root),
      );
      assert.equal(new Set(pages.map((page) => page.entry)).size, pages.length);
      assert.equal(new Set(pages.map((page) => page.entryScript)).size, pages.length);
      pages[0]!.remove();
      for (const page of pages.slice(1)) {
        assert.equal(fs.existsSync(path.join(page.folder, page.entry)), true);
        assert.equal(fs.existsSync(path.join(page.folder, page.entryScript)), true);
        page.remove();
      }
    });
  });

  test("leaves no page when the subject script cannot be prepared", (): void => {
    withRoot((root: string): void => {
      assert.throws(
        () => writeProductionModulePage({
          root,
          module: "src/index.ts",
          kind: "draw",
          title: "draw",
          body: "",
          script: (): string => { throw new Error("script preparation refused"); },
        }),
        { message: "script preparation refused" },
      );
      const folder: string = path.join(root, "node_modules", ".cache", "automovie", "draw");
      assert.deepEqual(fs.existsSync(folder) ? fs.readdirSync(folder) : [], []);
    });
  });

  test("refuses a missing subject module before writing anything", () => {
    withRoot((root: string): void => {
      assert.throws(
        () =>
          writeProductionModulePage({
            root,
            module: "src/missing.ts",
            kind: "draw",
            title: "draw",
            body: "",
            script: (): string => "",
          }),
        { message: `The subject module ${path.join(root, "src", "missing.ts")} does not exist` },
      );
      assert.equal(fs.existsSync(path.join(root, "node_modules")), false);
    });
  });
});
