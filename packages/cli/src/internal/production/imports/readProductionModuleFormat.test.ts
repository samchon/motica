import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { test } from "vitest";

import { readProductionModuleFormat } from "./readProductionModuleFormat";

test("names a source's format by its extension, else by its package scope's type", () => {
  const root: string = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "automovie-format-")));
  try {
    const scopes: Record<string, string> = {
      "esm/package.json": '{"type":"module"}',
      "cjs/package.json": '{"type":"commonjs"}',
      "none/package.json": '{"name":"film"}',
    };
    for (const [file, text] of Object.entries(scopes)) {
      fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    }
    const format = (file: string): string | undefined => {
      fs.writeFileSync(path.join(root, file), "");
      return readProductionModuleFormat(path.join(root, file));
    };
    // The extension decides, whatever the scope says.
    assert.deepEqual(
      ["cjs/a.mjs", "esm/a.cjs", "cjs/a.mts", "esm/a.cts"].map(format),
      ["module", "commonjs", "module-typescript", "commonjs-typescript"],
    );
    assert.deepEqual(
      ["esm/a.ts", "esm/a.js", "cjs/a.ts", "cjs/a.js"].map(format),
      ["module-typescript", "module", "commonjs-typescript", "commonjs"],
    );
    // A scope without a type is Node's syntax detection to settle, and so is any other extension.
    assert.deepEqual(["none/a.ts", "none/a.js", "esm/a.tsx", "esm/a.json"].map(format), [undefined, undefined, undefined, undefined]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
