import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { admitPole } from "./admitPole";

describe("admitPole", () => {
  test("refuses a nonzero relief value at a collapsed pole", () => {
    const result: ReturnType<typeof admitPole> = admitPole([0, 1e-300, 0], true);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.match(result.errors[0]!.reason, /deformed pole/);
  });

  test("admits a vanishing relief at a collapsed pole", () => {
    assert.deepEqual(admitPole([0, 0, 0], true), { success: true, value: null });
  });

  test("admits any relief away from a pole", () => {
    assert.deepEqual(admitPole([4, 1, -2], false), { success: true, value: null });
  });
});
