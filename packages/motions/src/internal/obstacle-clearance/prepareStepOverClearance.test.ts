import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareStepOverClearance } from "./prepareStepOverClearance";

describe("prepareStepOverClearance", () => {
  test("vanishes at span endpoints, covers measured interior demands, and bounds per-bin refinements", () => {
    const allowance = prepareStepOverClearance(
      { start: 1, end: 2 },
      (t: number): number => (t > 1.3 && t < 1.7 ? 0.04 : 0),
    );
    assert.equal(allowance.times[0], 1);
    assert.equal(allowance.times.at(-1), 2);
    assert.equal(allowance.at(1), 0);
    assert.equal(allowance.at(2), 0);
    assert.equal(allowance.at(0.5), 0);
    assert.equal(allowance.at(2.5), 0);
    assert.ok(allowance.at(1.5) >= 0.04 - 1e-12);
    assert.equal(allowance.revision(1.5), 0);

    // Raising clearance at 1.5 s updates peak and increments revision; lower demand returns false.
    assert.equal(allowance.include(1, 0.1), false);
    assert.equal(allowance.include(1.5, 0.02), false);
    assert.equal(allowance.include(1.5, 0.08), true);
    assert.ok(allowance.at(1.5) >= 0.08 - 1e-12);
    assert.ok(allowance.revision(1.5) >= 1);

    // Exhausting MAXIMUM_BIN_REFINEMENTS in the same bin eventually refuses further additions.
    let accepted: number = 1;
    for (let k: number = 1; k <= 20; ++k) {
      if (allowance.include(1.5, 0.08 + 0.01 * k)) ++accepted;
    }
    assert.ok(accepted < 20);
  });
});
