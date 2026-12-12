import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { positiveHumanVariationFinding } from "./positiveHumanVariationFinding";

describe("positiveHumanVariationFinding", (): void => {
  test("admits the least positive duration and refuses zero with an open lower bound", (): void => {
    assert.equal(positiveHumanVariationFinding("duration", Number.MIN_VALUE), null);
    const finding: IHumanMotionAbortProps | null = positiveHumanVariationFinding("duration", 0);
    assert.equal(finding?.axis, "duration");
    assert.ok(finding?.feasible?.kind === "range");
    assert.equal(finding.feasible.minimum, 0);
    assert.equal(finding.feasible.open, "minimum");
  });
});
