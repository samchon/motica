import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepare } from "./prepare";
import { readMissingGeometryRefusal } from "../../test/engine/geometry/readMissingGeometryRefusal";

describe("prepare", () => {
  test("keeps the station identity for an absent map", () => {
    assert.deepEqual(prepare(undefined), { success: true, value: undefined });
  });

  test("copies a root map and an increasing angle map", () => {
    const root = { type: "root" as const, pole: 2, end: "top" as const };
    const copied = prepare(root);
    assert.deepEqual(copied, { success: true, value: root });
    assert.ok(copied.success && copied.value !== root);
    assert.deepEqual(prepare({ type: "angle", bottom: -1, top: 1 }), {
      success: true,
      value: { type: "angle", bottom: -1, top: 1 },
    });
  });

  test("refuses a nonincreasing or overflowing angle span", () => {
    const reason: string =
      "angle parameter needs increasing endpoints and a representable span";
    assert.equal(readMissingGeometryRefusal(prepare({ type: "angle", bottom: 1, top: 1 })), reason);
    assert.equal(
      readMissingGeometryRefusal(prepare({ type: "angle", bottom: -Number.MAX_VALUE, top: Number.MAX_VALUE })),
      reason,
    );
  });
});
