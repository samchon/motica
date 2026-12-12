import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { deriveSeed } from "./deriveSeed";

describe("deriveSeed", (): void => {
  test("hashes the delimited UTF-8 fields in order", (): void => {
    // 64-bit FNV-1a of [0x66, 0x69, 0x6c, 0x6d, 0xff, 0x61, 0xff].
    assert.equal(deriveSeed("film", "a"), "b6a345413e267858");
    assert.notEqual(deriveSeed("film", "a", "b"), deriveSeed("film", "b", "a"));
    assert.notEqual(deriveSeed("film", "ab"), deriveSeed("film", "a", "b"));
  });
});
