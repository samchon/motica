import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareHumanInfluenceShape } from "./prepareHumanInfluenceShape";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** Instants `a` at 0 s, `b` at 1 s, `c` at 2 s and `d` at 3 s. */
const AT = (instant: "a" | "b" | "c" | "d"): number => ({ a: 0, b: 1, c: 2, d: 3 })[instant];

test("holds the first value before the first key and the last after the last", (): void => {
  const shape: (t: number) => number = requireMotionValue(prepareHumanInfluenceShape(AT, {
    keys: [
      { time: "b", value: 0.2 },
      { time: "c", value: 0.6 },
    ],
  }));
  assert.equal(shape(-1), 0.2);
  assert.equal(shape(1), 0.2);
  assert.equal(shape(2), 0.6);
  assert.equal(shape(5), 0.6);
  // Between two resting ends the span rises halfway at its middle.
  assert.ok(Math.abs(shape(1.5) - 0.4) < 1e-12);
});

test("passes through an inner key and keeps every span within its two keys", (): void => {
  // Monotone keys 0, 1, 2 at 0, 1 and 3 s.
  const rising: (t: number) => number = requireMotionValue(prepareHumanInfluenceShape(AT, {
    keys: [
      { time: "a", value: 0 },
      { time: "b", value: 1 },
      { time: "d", value: 2 },
    ],
  }));
  assert.equal(rising(1), 1);
  let last: number = rising(0);
  for (let t: number = 0.01; t <= 3; t += 0.01) {
    const value: number = rising(t);
    assert.ok(value >= last - 1e-12);
    last = value;
  }
  // A turning point rests: its value is the span's greatest.
  const peaked: (t: number) => number = requireMotionValue(prepareHumanInfluenceShape(AT, {
    keys: [
      { time: "a", value: 0 },
      { time: "b", value: 1 },
      { time: "c", value: 0 },
    ],
  }));
  for (let t: number = 0; t <= 2; t += 0.01) assert.ok(peaked(t) <= 1);
  assert.ok(Math.abs(peaked(1 + 1e-6) - peaked(1 - 1e-6)) < 1e-9);
});

test("rests at a key the author stops at, even inside a monotone run", (): void => {
  const stopped: (t: number) => number = requireMotionValue(prepareHumanInfluenceShape(AT, {
    keys: [
      { time: "a", value: 0 },
      { time: "b", value: 1, through: false },
      { time: "c", value: 2 },
    ],
  }));
  assert.ok(Math.abs(stopped(1 + 1e-6) - stopped(1)) < 1e-9);
  assert.ok(Math.abs(stopped(1) - stopped(1 - 1e-6)) < 1e-9);
});

test("refuses a shape with no key and a key listed before an earlier instant", (): void => {
  const empty: ReturnType<typeof prepareHumanInfluenceShape> = prepareHumanInfluenceShape(AT, { keys: [] });
  assert.equal(empty.value, null);
  assert.partialDeepStrictEqual(readMotionFinding(empty), { kind: "parameter", axis: "keys" });
  const reversed: ReturnType<typeof prepareHumanInfluenceShape> = prepareHumanInfluenceShape(AT, {
    keys: [
      { time: "c", value: 0 },
      { time: "b", value: 1 },
      { time: "a", value: 2 },
    ],
  });
  assert.ok(!reversed.success);
  assert.equal(reversed.value, null);
  assert.partialDeepStrictEqual(readMotionFinding(reversed), { kind: "parameter", axis: "keys[1].time" });
  assert.deepEqual(reversed.errors.map((error: IAutoMovieMotionError): string => error.axis), [
    "keys[1].time", "keys[2].time",
  ]);
});
