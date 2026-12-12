import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanTypeText } from "@automovie/interface";
import { key } from "./key";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

/** The ISO/IEC 9995 key pitch, metres. */
const P: number = 0.01905;

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-15, `${actual} vs ${expected}`);
}

describe("key", () => {
  test("centres the home row's inner keys half a pitch either side of its middle", (): void => {
    const g: IAutoMovieMotionHumanTypeText.IKeyResult = requireMotionValue(key("g"));
    near(g.at.x, 0.5 * P);
    assert.equal(g.at.z, 0);
    assert.equal(g.side, "left");
    const h: IAutoMovieMotionHumanTypeText.IKeyResult = requireMotionValue(key("h"));
    near(h.at.x, -0.5 * P);
    assert.equal(h.side, "right");
  });

  test("staggers the top row a quarter key and the bottom row half a key", (): void => {
    // q: column 0 of the top row, a quarter key left of a: 4.75 pitches.
    const q: IAutoMovieMotionHumanTypeText.IKeyResult = requireMotionValue(key("q"));
    near(q.at.x, 4.75 * P);
    near(q.at.z, P);
    // m: column 6 of the bottom row, half a key right: −2 pitches.
    const m: IAutoMovieMotionHumanTypeText.IKeyResult = requireMotionValue(key("m"));
    near(m.at.x, -2 * P);
    near(m.at.z, -P);
    assert.equal(m.side, "right");
  });

  test("reads a capital as its letter and puts the space bar under the right thumb", (): void => {
    assert.deepEqual(requireMotionValue(key("G")), requireMotionValue(key("g")));
    const space: IAutoMovieMotionHumanTypeText.IKeyResult = requireMotionValue(key(" "));
    near(space.at.x, -1.5 * P);
    near(space.at.z, -2 * P);
    assert.equal(space.side, "right");
  });

  test("refuses a key the letter rows have not", (): void => {
    const declined: ReturnType<typeof key> = key("1");
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(declined);
    assert.deepEqual([refusal.axis, refusal.value, declined.value], ["text", "1", null]);
  });
});
