import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { HumanPhysicsActionSecond } from "./HumanPhysicsActionSecond";

describe("HumanPhysicsActionSecond", () => {
  test("resolves immediate start and end bounds on the local action clock", () => {
    assert.deepEqual(
      HumanPhysicsActionSecond({ event: "start", offset: 0.15 }, "from", 2, { end: 3.5 }, undefined).value,
      { kind: "second", value: 0.15 },
    );
    assert.deepEqual(
      HumanPhysicsActionSecond({ event: "end", offset: -0.25 }, "to", 2, { end: 3.5 }, undefined).value,
      { kind: "second", value: 3.25 },
    );
  });

  test("selects the indexed event occurrence on the action plan and refuses missing occurrences", () => {
    const secondHit = HumanPhysicsActionSecond(
      { event: "strike", index: 1, offset: 0.1 },
      "from",
      0,
      { end: 2 },
      undefined,
    );
    assert.ok(secondHit.success && secondHit.value.kind === "events");
    const resolved = secondHit.value.read([
          { name: "ready", time: 0.2 },
          { name: "strike", time: 0.5 },
          { name: "strike", time: 1.1 },
        ]);
    assert.ok(resolved.success && nclose(resolved.value, 1.2, 1e-12));
    const missing = secondHit.value.read([{ name: "strike", time: 0.5 }]);
    assert.ok(!missing.success && missing.value === null);
    assert.equal(missing.errors[0]?.axis, "balance.from");
  });

  test("subtracts the action offset from resolved external anchors and refuses unresolved or negative indices", () => {
    const resolved = HumanPhysicsActionSecond(
      { of: "partner", event: "catch", index: 2, offset: 0.05 },
      "to",
      3,
      { end: 2 },
      (instant) => {
        assert.deepEqual(instant, { of: "partner", event: "catch", index: 2, offset: 0.05 });
        return { success: true, value: 4.75 };
      },
    );
    assert.deepEqual(resolved.value, { kind: "second", value: 1.75 });

    const unbound = HumanPhysicsActionSecond(
      { of: "partner", event: "catch" }, "from", 0, { end: 2 }, undefined,
    );
    const negative = HumanPhysicsActionSecond(
      { event: "strike", index: -1 }, "from", 0, { end: 2 }, undefined,
    );
    for (const result of [unbound, negative]) {
      assert.ok(!result.success && result.value === null);
      assert.equal(result.errors[0]?.axis, "balance.from");
    }
  });
});
