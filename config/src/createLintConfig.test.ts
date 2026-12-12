import assert from "node:assert/strict";
import { test } from "vitest";

import { createLintConfig } from "./createLintConfig";

void test("can limit lint checks to the calling project's source", () => {
  const defaults = createLintConfig();
  const sourceOnly = createLintConfig({ sourceOnly: true });
  assert.equal(defaults.files, undefined);
  assert.deepEqual(sourceOnly.files, [
    "src/**/*.ts",
    "src/**/*.tsx",
    "src/**/*.mts",
    "src/**/*.cts",
  ]);
  assert.deepEqual(
    sourceOnly.rules?.["boundaries/element-types"],
    defaults.rules?.["boundaries/element-types"],
  );
});
