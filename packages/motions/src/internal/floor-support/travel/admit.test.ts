import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { admit } from "./admit";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("admit", () => {
  test("tags an untagged count or place", () => {
    assert.deepEqual(requireMotionValue(admit({ toward: "left", halfTurns: 2 })), {
      toward: "left",
      type: "halfTurns",
      halfTurns: 2,
    });
    assert.deepEqual(requireMotionValue(admit({ toward: "right", end: "prone", to: { x: 1, y: 0, z: 2 } })), {
      toward: "right",
      end: "prone",
      type: "to",
      to: { x: 1, y: 0, z: 2 },
    });
  });

  test("keeps a tag that matches its destination", () => {
    assert.deepEqual(requireMotionValue(admit({ toward: "left", type: "halfTurns", halfTurns: 3 })), {
      toward: "left",
      type: "halfTurns",
      halfTurns: 3,
    });
    assert.equal(requireMotionValue(admit({ toward: "left", type: "to", to: { x: 0, y: 0, z: 1 } })).type, "to");
  });

  test("refuses both destinations, neither, or a tag that disagrees", () => {
    const requests: readonly Parameters<typeof admit>[0][] = [
      { toward: "left", halfTurns: 2, to: { x: 1, y: 0, z: 0 } },
      { toward: "left" },
      { toward: "left", type: "to", halfTurns: 2 },
      { toward: "left", type: "halfTurns", to: { x: 1, y: 0, z: 0 } },
    ];
    for (const request of requests) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(admit(request));
      assert.deepEqual([finding.kind, finding.axis], ["parameter", "halfTurns"]);
    }
  });
});
