import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { badHumanFrameBeyondClearance } from "./badHumanFrameBeyondClearance";

describe("badHumanFrameBeyondClearance", () => {
  test("offers the landing room left after one foot length as the clearance range", () => {
    const failure = badHumanFrameBeyondClearance(0.5, 0.3);
    assert.equal(failure.kind, "reach");
    assert.equal(failure.value, 0.5);
    assert.deepEqual(failure.feasible, { kind: "range", minimum: 0, maximum: 0.3, unit: "m" });
    assert.ok(failure.reason.includes("0.3 m"));
    assert.equal(failure.fix, "choose a clearance within the available landing room");
  });

  test("offers no range and asks for a deeper deck when the landing is shorter than a foot", () => {
    const failure = badHumanFrameBeyondClearance(0.1, -0.05);
    assert.equal(failure.feasible, null);
    assert.equal(failure.fix, "stage a deeper landing deck");
  });

  test("leaves the range open above when the landing has no far edge to reserve from", () => {
    const failure = badHumanFrameBeyondClearance(0.2, null);
    assert.deepEqual(failure.feasible, { kind: "range", minimum: 0, maximum: null, unit: "m" });
    assert.equal(failure.reason, "the heel must land at or beyond the obstacle's far edge");
  });
});
