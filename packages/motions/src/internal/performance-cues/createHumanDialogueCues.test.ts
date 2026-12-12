
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { createHumanDialogueCues } from "./createHumanDialogueCues";

test("cues each line's start, accents, phrase ends and end in time order", () => {
  assert.deepEqual(
    requireMotionValue(createHumanDialogueCues([
      { start: 3, end: 5, accents: [4] },
      { start: 0, end: 2, accents: [1.5, 0.5], phrases: [1] },
    ])),
    [
      { name: "lineStart", time: 0 },
      { name: "accent", time: 0.5 },
      { name: "phraseEnd", time: 1 },
      { name: "accent", time: 1.5 },
      { name: "lineEnd", time: 2 },
      { name: "lineStart", time: 3 },
      { name: "accent", time: 4 },
      { name: "lineEnd", time: 5 },
    ],
  );
});

test("keeps a line's own order where two cues share a second", () => {
  assert.deepEqual(
    requireMotionValue(createHumanDialogueCues([{ start: 1, end: 1, accents: [1] }])).map(({ name }) => name),
    ["lineStart", "accent", "lineEnd"],
  );
});

test("refuses a line ending before it starts and an accent or phrase end outside its line", () => {
  const cases = [
    { path: "end", line: { start: 2, end: 1 } },
    { path: "accents[0]", line: { start: 2, end: 3, accents: [3.5] } },
    { path: "phrases[0]", line: { start: 2, end: 3, phrases: [1.5] } },
  ];
  for (const { path, line } of cases) {
    const result = createHumanDialogueCues([{ start: 0, end: 1 }, line]);
    assert.ok(!result.success);
    assert.deepEqual(result.value, [{ name: "lineStart", time: 0 }, { name: "lineEnd", time: 1 }]);
    assert.equal(result.errors[0]?.path, `lines[1].${path}`);
  }
});
