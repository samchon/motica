import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IGroupDanceCount } from "./IGroupDanceCount";
import { countGroupDanceBeats } from "./countGroupDanceBeats";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("countGroupDanceBeats", () => {
  test("counts four beats per conga phrase and eight beats per phrase for other group dances", () => {
    const conga: IGroupDanceCount = requireMotionValue(countGroupDanceBeats({ kind: "conga", repeats: 3 }));
    assert.deepEqual(conga, { repeats: 3, vary: 0.02, counts: 12 });

    const line: IGroupDanceCount = requireMotionValue(countGroupDanceBeats({
      kind: "line",
      repeats: 2,
      vary: 0,
    }));
    assert.deepEqual(line, { repeats: 2, vary: 0, counts: 16 });
  });

  test("rounds fractional repeats >= 1 and refuses counts below 1 or negative timing variation", () => {
    assert.deepEqual(requireMotionValue(countGroupDanceBeats({ kind: "conga", repeats: 1.6 })), {
      repeats: 2,
      vary: 0.02,
      counts: 8,
    });
    for (const repeats of [0, 0.4, -2]) {
      const result: ReturnType<typeof countGroupDanceBeats> = countGroupDanceBeats({ kind: "conga", repeats });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.kind, "parameter");
      assert.equal(result.errors[0]?.axis, "repeats");
      assert.equal(result.errors[0]?.value, repeats);
    }
    const variation: ReturnType<typeof countGroupDanceBeats> = countGroupDanceBeats({ kind: "line", vary: -0.01 });
    assert.ok(!variation.success);
    assert.equal(variation.value, null);
    assert.equal(variation.errors[0]?.kind, "parameter");
    assert.equal(variation.errors[0]?.axis, "vary");
  });
});
