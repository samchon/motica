import assert from "node:assert/strict";
import { test } from "vitest";
import { gripDigitBones } from "./gripDigitBones";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("keeps the full grip when no digits are selected", () => {
  assert.equal(requireMotionValue(gripDigitBones("left", "precision", undefined)), undefined);
});

test("writes only the selected digits' bones", () => {
  const bones: NonNullable<ReturnType<typeof gripDigitBones>['value']> = requireMotionValue(gripDigitBones("right", "power", ["Index"]))!;
  assert.ok(bones.length > 0);
  assert.ok(bones.every((bone) => bone.startsWith("rightIndex")));
});

test("refuses no digit, a repeated digit or one the grip kind does not close", () => {
  for (const digits of [[], ["Index", "Index"], ["Little"]] as const)
    assert.equal(readMotionFinding(gripDigitBones("left", "precision", digits)).axis, "digits.close");
});
