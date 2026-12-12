import assert from "node:assert/strict";
import { test } from "vitest";
import { admitHumanStrokeClockWindow } from "./admitHumanStrokeClockWindow";
import { describeHumanRefusalFeasible } from "../human-refusal-diagnostics/describeHumanRefusalFeasible";
import { readMotionFinding } from "../test/motions/readMotionFinding";

test("admitHumanStrokeClockWindow admits whole cycles over a window that ends after it starts", () => {
  assert.equal(admitHumanStrokeClockWindow(3, 1, 1.5).success, true);
});

test("admitHumanStrokeClockWindow refuses an empty or reversed window with the open range after its start", () => {
  for (const end of [1, 0.5]) {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(admitHumanStrokeClockWindow(3, 1, end));
    assert.equal(error.axis, "until");
    assert.equal(error.value, end);
    assert.equal(error.fix, "name an end instant after the start instant");
    assert.equal(describeHumanRefusalFeasible(error.feasible!), "more than 1 s");
  }
});

test("admitHumanStrokeClockWindow refuses the count before the window", () => {
  assert.equal(readMotionFinding(admitHumanStrokeClockWindow(0, 1, 0)).axis, "count");
});
