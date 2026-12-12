import assert from "node:assert/strict";
import { test } from "vitest";

import { parseJsonFile } from "./parseJsonFile";

test("parses a JSON file's text and names the file whose text is not JSON", () => {
  assert.deepEqual(parseJsonFile('{"a":[1,null]}', "props.json"), { a: [1, null] });
  assert.throws(
    () => parseJsonFile("{ a:", "docs/props.json"),
    (error: unknown): boolean =>
      error instanceof Error &&
      error.message === "docs/props.json is not JSON" &&
      error.cause instanceof SyntaxError,
  );
});
