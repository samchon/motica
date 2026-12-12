import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs/promises";
import { createRequire } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import type { IDigestCaptureSourceProps } from "./IDigestCaptureSourceProps";
import { digestCaptureSource } from "./digestCaptureSource";

describe("digestCaptureSource", () => {
  test("returns null outside a git checkout", async () => {
    await withRoot(async (root: string): Promise<void> => {
      await fs.writeFile(path.join(root, "film.ts"), "export {};\n");
      assert.equal(await digestCaptureSource(props(root)), null);
    });
  });

  test("is stable for one state and names the module the same however it is spelled", async () => {
    await withCheckout(async (root: string): Promise<void> => {
      const clean: string | null = await digestCaptureSource(props(root));
      assert.match(clean ?? "", /^[0-9a-f]{64}$/u);
      assert.equal(await digestCaptureSource(props(root)), clean);
      assert.equal(
        await digestCaptureSource({ ...props(root), module: path.join(root, "src", "film.ts") }),
        clean,
      );
    });
  });

  test("changes with the module, the props text and the backend", async () => {
    await withCheckout(async (root: string): Promise<void> => {
      await fs.writeFile(path.join(root, "a.json"), "{}\n");
      await fs.writeFile(path.join(root, "b.json"), "{}\n");
      await fs.writeFile(path.join(root, "c.json"), '{"x":1}\n');
      await commit(root);
      const base: IDigestCaptureSourceProps = { ...props(root), props: "a.json" };
      const digests: (string | null)[] = await Promise.all([
        digestCaptureSource(base),
        digestCaptureSource({ ...base, props: null }),
        digestCaptureSource({ ...base, props: "c.json" }),
        digestCaptureSource({ ...base, module: "src/other.ts" }),
        digestCaptureSource({ ...base, backend: "chromium 2" }),
      ]);
      assert.equal(new Set(digests).size, digests.length);
      // Only the props text counts, not its file name.
      assert.equal(await digestCaptureSource({ ...base, props: "b.json" }), digests[0]);
    });
  });

  test("covers tracked edits, staged or not, deletions and untracked files git does not ignore", async () => {
    await withCheckout(async (root: string): Promise<void> => {
      const film: string = path.join(root, "src", "film.ts");
      const clean: string | null = await digestCaptureSource(props(root));

      await fs.writeFile(film, "export const edited = 1;\n");
      const edited: string | null = await digestCaptureSource(props(root));
      execFileSync("git", ["-C", root, "add", "-A"]);
      assert.equal(await digestCaptureSource(props(root)), edited);
      assert.notEqual(edited, clean);

      // Restoring the committed bytes restores the clean digest.
      await fs.writeFile(film, "export {};\n");
      execFileSync("git", ["-C", root, "add", "-A"]);
      assert.equal(await digestCaptureSource(props(root)), clean);

      await fs.rm(film);
      const deleted: string | null = await digestCaptureSource(props(root));
      assert.notEqual(deleted, clean);
      assert.notEqual(deleted, edited);
      await fs.writeFile(film, "export {};\n");

      await fs.writeFile(path.join(root, "ignored.log"), "noise\n");
      assert.equal(await digestCaptureSource(props(root)), clean);
      await fs.writeFile(path.join(root, "src", "added.ts"), "export {};\n");
      assert.notEqual(await digestCaptureSource(props(root)), clean);
    });
  });

  test("covers installed SDK runtime files, including packages resolved from a containing workspace", async () => {
    await withCheckout(async (root: string): Promise<void> => {
      const outer: string = path.join(root, "node_modules", "@automovie", "outer");
      // A pnpm install keeps a transitive package beside its dependent only.
      const inner: string = path.join(outer, "node_modules", "@automovie", "inner");
      const production: string = path.join(root, "production");
      await fs.mkdir(path.join(production, "src"), { recursive: true });
      await fs.writeFile(path.join(production, "src", "film.ts"), "export {};\n");
      await fs.writeFile(
        path.join(production, "package.json"),
        '{"name":"film","dependencies":{"@automovie/another":"1.0.0"}}\n',
      );
      await writePackage(path.join(root, "node_modules", "@automovie", "another"), {
        name: "@automovie/another",
        version: "1.0.0",
      });
      await writePackage(outer, {
        name: "@automovie/outer",
        version: "1.0.0",
        main: "index.js",
        exports: { ".": { import: "./index.mjs", default: "./index.js" }, "./lib/*": "./lib/*.js" },
        dependencies: { "@automovie/inner": "1.0.0", other: "1.0.0" },
      });
      await fs.writeFile(path.join(outer, "index.js"), "a");
      await fs.mkdir(path.join(outer, "lib"));
      await fs.writeFile(path.join(outer, "lib", "part.js"), "a");
      const load: NodeJS.Require = createRequire(path.join(production, "package.json"));
      assert.equal(load.resolve("@automovie/outer/lib/part"), path.join(outer, "lib", "part.js"));
      await writePackage(inner, { name: "@automovie/inner", version: "1.0.0", types: "./index.d.ts" });
      await fs.writeFile(path.join(inner, "index.d.ts"), "a");
      const base: string | null = await digestCaptureSource(props(production));

      async function changes(edit: () => Promise<void>, undo: () => Promise<void>): Promise<boolean> {
        await edit();
        const after: string | null = await digestCaptureSource(props(production));
        await undo();
        assert.equal(await digestCaptureSource(props(production)), base);
        return after !== base;
      }
      const write = (file: string, text: string) => (): Promise<void> => fs.writeFile(file, text);

      // A named entry, present or absent, and the version count.
      assert.equal(await changes(write(path.join(outer, "index.js"), "b"), write(path.join(outer, "index.js"), "a")), true);
      assert.equal(
        await changes(write(path.join(outer, "index.mjs"), "a"), () => fs.rm(path.join(outer, "index.mjs"))),
        true,
      );
      const manifest: string = await fs.readFile(path.join(inner, "package.json"), "utf8");
      assert.equal(
        await changes(
          write(path.join(inner, "package.json"), manifest.replace("1.0.0", "1.0.1")),
          write(path.join(inner, "package.json"), manifest),
        ),
        true,
      );
      // The transitive package's entry counts.
      assert.equal(await changes(write(path.join(inner, "index.d.ts"), "b"), write(path.join(inner, "index.d.ts"), "a")), true);
      // A runtime file behind a subpath pattern can still be drawn.
      assert.equal(
        await changes(write(path.join(outer, "lib", "part.js"), "b"), write(path.join(outer, "lib", "part.js"), "a")),
        true,
      );
    });
  });
});

function props(root: string): IDigestCaptureSourceProps {
  return { root, module: "src/film.ts", props: null, backend: "chromium 1" };
}

async function writePackage(folder: string, manifest: object): Promise<void> {
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, "package.json"), JSON.stringify(manifest));
}

async function commit(root: string): Promise<void> {
  execFileSync("git", ["-C", root, "add", "-A"]);
  execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "c"]);
}

async function withCheckout(run: (root: string) => Promise<void>): Promise<void> {
  await withRoot(async (root: string): Promise<void> => {
    execFileSync("git", ["-C", root, "init", "-q"]);
    execFileSync("git", ["-C", root, "config", "core.autocrlf", "false"]);
    await fs.mkdir(path.join(root, "src"));
    await fs.writeFile(path.join(root, "src", "film.ts"), "export {};\n");
    await fs.writeFile(path.join(root, ".gitignore"), "node_modules\n*.log\n");
    await commit(root);
    await run(root);
  });
}

async function withRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root: string = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "automovie-source-")));
  try {
    await run(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}
