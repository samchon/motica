import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { matchInstant } from "./matchInstant";
import { sameInstant } from "./sameInstant";

describe("matchInstant", () => {
  test("admits one second summed from its phases in either order", () => {
    // 0.6000000000000001 against 0.6.
    const forward: number = (0.1 + 0.2) + 0.3;
    const backward: number = 0.1 + (0.2 + 0.3);
    assert.notEqual(forward, backward);
    assert.equal(sameInstant(forward, backward), true);
    assert.deepEqual(matchInstant("open", forward, backward), {
      success: true,
      value: undefined,
    });
  });

  test("tells a real difference from rounding", () => {
    assert.equal(sameInstant(2.3, 2.3 + 1e-9), false);
    const result: ReturnType<typeof matchInstant> = matchInstant("open", 2.3 + 1e-9, 2.3);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.axis, "open");
    assert.match(result.errors[0]!.reason, /measured second 2\.3/);
    assert.deepEqual(result.errors[0]!.feasible, {
      kind: "range", minimum: 2.3, maximum: 2.3, unit: "s",
    });
  });

  test("refuses a set second on a fall without a canopy, and an unset one", () => {
    const extra: ReturnType<typeof matchInstant> = matchInstant("open", 1, undefined);
    assert.equal(extra.success, false);
    assert.match(extra.errors[0]!.reason, /no canopy/);
    assert.equal(extra.errors[0]!.value, 1);
    const missing: ReturnType<typeof matchInstant> = matchInstant("open", undefined, 1);
    assert.equal(missing.success, false);
    assert.equal(missing.errors[0]!.value, undefined);
    assert.equal(missing.errors[0]!.axis, "open");
  });
});
