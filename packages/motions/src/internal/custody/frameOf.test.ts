import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { frameOf } from "./frameOf";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const GIVER = { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
const TAKER = { position: { x: 1, y: 1, z: 0 }, rotation: { x: 0, y: 1, z: 0, w: 0 } };
const MEETING = {
  meeting: { roles: [{ name: "giver", subject: "ana" }, { name: "taker", subject: "ben" }] },
  frames: { giver: GIVER, taker: TAKER },
};

describe("frameOf", () => {
  test("reads the frame of the role the performer plays", () => {
    assert.equal(requireMotionValue(frameOf({ subject: "ana" }, MEETING)), GIVER);
    assert.equal(requireMotionValue(frameOf({ subject: "ben" }, MEETING)), TAKER);
  });

  test("refuses a performer with no role, or a role without a frame, listing the cast", () => {
    for (const [subject, meeting] of [
      ["cy", MEETING],
      ["ben", { ...MEETING, frames: { giver: GIVER } }],
    ] as const) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(frameOf({ subject }, meeting));
      assert.equal(finding.value, subject);
      assert.deepEqual(finding.feasible, { kind: "alternatives", values: ["ana", "ben"] });
    }
  });
});
