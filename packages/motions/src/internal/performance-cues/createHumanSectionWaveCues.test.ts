
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { createHumanSectionWaveCues } from "./createHumanSectionWaveCues";

test("cues each section at its distance over the wave's speed from its origin", () => {
  assert.deepEqual(requireMotionValue(createHumanSectionWaveCues({ start: 1, speed: 2, distances: [0, 2, 2, 5] })), [
    { name: "section", time: 1 },
    { name: "section", time: 2 },
    { name: "section", time: 2 },
    { name: "section", time: 3.5 },
  ]);
});

test("cues the seconds form as given", () => {
  assert.deepEqual(requireMotionValue(createHumanSectionWaveCues({ times: [0.5, 1, 1] })), [
    { name: "section", time: 0.5 },
    { name: "section", time: 1 },
    { name: "section", time: 1 },
  ]);
});

test("refuses no sections, a negative origin or value, a non-positive speed and a section out of order", () => {
  const cases = [
    { path: "times", result: createHumanSectionWaveCues({ times: [] }) },
    { path: "start", result: createHumanSectionWaveCues({ start: -1, speed: 1, distances: [0] }) },
    { path: "speed", result: createHumanSectionWaveCues({ start: 0, speed: 0, distances: [0] }) },
    { path: "times[0]", result: createHumanSectionWaveCues({ times: [-1] }) },
  ];
  for (const { path, result } of cases) {
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.path, path);
  }
  const outOfOrder = createHumanSectionWaveCues({ times: [2, 1] });
  assert.ok(!outOfOrder.success);
  assert.deepEqual(outOfOrder.value, [{ name: "section", time: 2 }]);
  assert.equal(outOfOrder.errors[0]?.path, "times[1]");
});
