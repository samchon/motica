import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { seedBytes } from "./seedBytes";

describe("seedBytes", () => {
  test("terminates the seed and every ID with 0xff", () => {
    assert.deepEqual([...seedBytes("ab", ["c"])], [0x61, 0x62, 0xff, 0x63, 0xff]);
    assert.deepEqual([...seedBytes("", [])], [0xff]);
    assert.deepEqual([...seedBytes("a", ["", "é"])], [0x61, 0xff, 0xff, 0xc3, 0xa9, 0xff]);
  });

  test("encodes text as UTF-8", () => {
    assert.deepEqual([...seedBytes("é", [])], [0xc3, 0xa9, 0xff]);
  });

  test("keeps a surrogate pair whole across a chunk boundary", () => {
    // U+1F600 crosses the 4096-unit chunk edge and encodes as F0 9F 98 80.
    const text: string = "a".repeat(4095) + "\u{1F600}b";
    const expected: number[] = new Array<number>(4095).fill(0x61);
    expected.push(0xf0, 0x9f, 0x98, 0x80, 0x62, 0xff);
    assert.deepEqual([...seedBytes(text, [])], expected);
  });
});
