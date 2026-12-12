
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { createHumanOrderCues } from "./createHumanOrderCues";

test("cues each word of execution and its preparatory word before it, in time order", () => {
  assert.deepEqual(
    requireMotionValue(createHumanOrderCues([
      { word: "fire", time: 6, caution: 1 },
      { word: "aim", time: 3, caution: 2 },
      { word: "halt", time: 8 },
    ])),
    [
      { name: "aimCaution", time: 1 },
      { name: "aim", time: 3 },
      { name: "fireCaution", time: 5 },
      { name: "fire", time: 6 },
      { name: "halt", time: 8 },
    ],
  );
});

test("refuses a non-positive caution, one before the film and one at or before the previous word", () => {
  for (const order of [{ word: "go", time: 2, caution: 0 }, { word: "go", time: 1, caution: 2 }]) {
    const result = createHumanOrderCues([order]);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.path, "orders[0].caution");
  }
  const overlap = createHumanOrderCues([
    { word: "ready", time: 1 },
    { word: "go", time: 2, caution: 1 },
  ]);
  assert.ok(!overlap.success);
  assert.deepEqual(overlap.value, [{ name: "ready", time: 1 }]);
  assert.equal(overlap.errors[0]?.location?.filmTime, 1);
  assert.equal(overlap.errors[0]?.path, "orders[1].caution");
  assert.equal(
    requireMotionValue(createHumanOrderCues([
      { word: "ready", time: 1 },
      { word: "go", time: 2, caution: 0.5 },
    ])).length,
    3,
  );
});

test("keeps the original row when the same command record occurs twice", () => {
  const command = { word: "go", time: 2, caution: 1 };
  const result = createHumanOrderCues([command, command]);
  assert.ok(!result.success);
  assert.deepEqual(result.value, [{ name: "goCaution", time: 1 }, { name: "go", time: 2 }]);
  assert.equal(result.errors[0]?.path, "orders[1].caution");
});
