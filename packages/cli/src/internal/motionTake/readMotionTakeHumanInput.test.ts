import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { readMotionTakeHumanInput } from "./readMotionTakeHumanInput";

describe("readMotionTakeHumanInput", () => {
  test("reads the input the source registers for the shot", () => {
    const hero = { seed: "7" };
    const registered = readMotionTakeHumanInput({ B: hero }, "B");
    assert(registered.success);
    assert.equal(registered.value, hero);
  });

  test("refuses a shot without a registered input, including an inherited name", () => {
    for (const shot of ["C", "toString", "constructor"]) {
      const refused = readMotionTakeHumanInput({ B: { seed: "7" } }, shot);
      assert.equal(refused.success, false);
      assert.equal(refused.value, null);
      assert.equal(refused.errors[0]?.reason, `take-provider: no Human source registered for shot ${shot}`);
    }
  });
});
