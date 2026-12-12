import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { transferEvent } from "./transferEvent";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("transferEvent", () => {
  test("adds the transfer event when the act names none", () => {
    assert.deepEqual(requireMotionValue(transferEvent([{ name: "released", time: 2 }], "taken", 0.5)), [{ name: "taken", time: 0.5 }]);
  });

  test("adds nothing when the act's own event sits at the transfer, within 1e-9 s", () => {
    assert.deepEqual(requireMotionValue(transferEvent([{ name: "taken", time: 0.5 }], "taken", 0.5 + 5e-10)), []);
  });

  test("refuses an act event away from the transfer", () => {
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(transferEvent([{ name: "released", time: 1 }], "released", 1.25, 4.25));
    assert.equal(finding.axis, "time");
    assert.equal(finding.value, 1.25);
    assert.equal(finding.location?.filmTime, 4.25);
  });
});
