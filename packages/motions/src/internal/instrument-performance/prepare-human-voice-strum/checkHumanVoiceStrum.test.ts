import assert from "node:assert/strict";
import { test } from "vitest";
import { checkHumanVoiceStrum } from "./checkHumanVoiceStrum";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";


function assertAxis(result: ReturnType<typeof checkHumanVoiceStrum>, axis: string): void {
  assert.equal(readMotionFinding(result).axis, axis);
}

test("passes the last crossing on with the envelope that encloses the crossings", () => {
  const envelope = { index: 0, start: 1, end: 3 };
  assert.deepEqual(requireMotionValue(checkHumanVoiceStrum(envelope, 1.5, 2.5, undefined)), { crossing: 2.5, envelope });
  assert.deepEqual(requireMotionValue(checkHumanVoiceStrum(undefined, 1.5, 2.5, undefined)), { crossing: 2.5, envelope: undefined });
});

test("refuses an envelope that does not strictly enclose its crossings", () => {
  assertAxis(checkHumanVoiceStrum({ index: 2, start: 1.5, end: 3 }, 1.5, 2.5, undefined), "strums[2]");
  assertAxis(checkHumanVoiceStrum({ index: 2, start: 1, end: 2.5 }, 1.5, 2.5, undefined), "strums[2]");
});

test("needs time between an authored strum and its neighbour", () => {
  const previous = { crossing: 2.5, envelope: { index: 0, start: 1, end: 3 } };
  assertAxis(checkHumanVoiceStrum({ index: 1, start: 3, end: 5 }, 3.5, 4, previous), "strums[1]");
  assert.deepEqual(requireMotionValue(checkHumanVoiceStrum({ index: 1, start: 3.1, end: 5 }, 3.5, 4, previous)).crossing, 4);
  // A default strum after an authored one starts at its first crossing.
  assertAxis(checkHumanVoiceStrum(undefined, 3, 4, previous), "strums[0]");
});

test("leaves two default strums to the crossings themselves", () => {
  const previous = { crossing: 2.5, envelope: undefined };
  assert.deepEqual(requireMotionValue(checkHumanVoiceStrum(undefined, 2.5, 3, previous)), { crossing: 3, envelope: undefined });
});
