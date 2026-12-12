import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareHumanFootPedalTiming } from "./prepareHumanFootPedalTiming";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanFootPedalTiming } from "./IHumanFootPedalTiming";


function assertAxis(result: ReturnType<typeof prepareHumanFootPedalTiming>, axis: string): void {
  assert.equal(readMotionFinding(result).axis, axis);
}

test("ramps one press from the action start to its end", () => {
  assert.deepEqual(requireMotionValue(prepareHumanFootPedalTiming([{ start: 1, end: 2 }], 3, undefined)), {
    strokes: [{ start: 0, peak: 1, release: 2, end: 3, share: 1 }],
    contactStart: 0,
    contactEnd: 3,
    events: [
      { name: "down1", time: 1 },
      { name: "up1", time: 2 },
    ],
  });
});

test("shares the midpoint of a gap between two presses", () => {
  const timing: IHumanFootPedalTiming = requireMotionValue(prepareHumanFootPedalTiming([{ start: 1, end: 2, share: 0.5 }, { start: 3, end: 4 }], 5, undefined));
  assert.deepEqual(timing.strokes, [
    { start: 0, peak: 1, release: 2, end: 2.5, share: 0.5 },
    { start: 2.5, peak: 3, release: 4, end: 5, share: 1 },
  ]);
});

test("stages the raised transfer around authored first and last ramps", () => {
  const timing: IHumanFootPedalTiming = requireMotionValue(prepareHumanFootPedalTiming(
    [{ attack: 0.5, start: 1, end: 2, released: 4.5 }],
    5,
    { start: 0.2, end: 4.8, clearance: 0.05 },
  ));
  assert.equal(timing.contactStart, 0.5);
  assert.equal(timing.contactEnd, 4.5);
  assert.deepEqual(timing.events.map(({ name }) => name), [
    "pedalApproach", "attack1", "down1", "up1", "released1", "pedalReturn",
  ]);
});

test("refuses an empty drive, overlapping holds and a share outside zero to one", () => {
  assertAxis(prepareHumanFootPedalTiming([], 3, undefined), "presses");
  assertAxis(prepareHumanFootPedalTiming([{ start: 0, end: 1 }], 3, undefined), "presses[0]");
  assertAxis(prepareHumanFootPedalTiming([{ start: 1, end: 2 }, { start: 1.5, end: 2.5 }], 3, undefined), "presses[1]");
  assertAxis(prepareHumanFootPedalTiming([{ start: 1, end: 2, share: 1.5 }], 3, undefined), "presses[0]");
  assertAxis(prepareHumanFootPedalTiming([{ start: 1, end: 3 }], 3, undefined), "presses[0]");
});

test("refuses a transfer that leaves after the first ramp or without clearance", () => {
  const press = [{ attack: 0.5, start: 1, end: 2, released: 4.5 }];
  assertAxis(prepareHumanFootPedalTiming(press, 5, { start: 0.5, end: 4.8, clearance: 0.05 }), "staging");
  assertAxis(prepareHumanFootPedalTiming(press, 5, { start: 0.2, end: 4.8, clearance: 0 }), "staging");
});
