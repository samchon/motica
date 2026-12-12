import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { nonnegativeHumanVariationFinding } from "./nonnegativeHumanVariationFinding";

describe("nonnegativeHumanVariationFinding", (): void => {
  test("admits zero and refuses the next value below it with the range in metres", (): void => {
    assert.equal(nonnegativeHumanVariationFinding("radius", 0, "m"), null);
    const finding: IHumanMotionAbortProps | null = nonnegativeHumanVariationFinding("radius", -Number.MIN_VALUE, "m");
    assert.ok(finding !== null);
    assert.equal(finding.kind, "parameter");
    assert.equal(finding.axis, "radius");
    assert.deepEqual(finding.feasible, { kind: "range", minimum: 0, maximum: null, unit: "m" });
    assert.equal(finding.fix, "give the radius as 0 or more metres");
  });

  test("words a unitless value without a unit", (): void => {
    const finding: IHumanMotionAbortProps | null = nonnegativeHumanVariationFinding("share", -0.5, "");
    assert.ok(finding !== null);
    assert.equal(finding.reason, "a share of -0.5");
    assert.equal(finding.fix, "give the share as 0 or more");
  });
});
