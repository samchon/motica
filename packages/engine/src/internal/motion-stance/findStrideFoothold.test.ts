import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { findStrideFoothold } from "./findStrideFoothold";

const sole = [{ x: -0.05, y: 0, z: -0.1 }, { x: 0.05, y: 0, z: -0.1 }, { x: 0.05, y: 0, z: 0.15 }, { x: -0.05, y: 0, z: 0.15 }];
const level = { height: (): number => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };

describe("findStrideFoothold", () => {
  test("keeps the nominal plant when it holds", () => {
    const found = findStrideFoothold({ sole, radius: 0.5 } as never, 0.1, level, { x: 1, y: 0, z: 2 }, 0);
    assert.deepEqual(found, { success: true, value: { position: { x: 1, y: 0, z: 2 }, normal: { x: 0, y: 1, z: 0 } } });
  });
  test("moves to the nearest sampled site the stance range contains", () => {
    const found = findStrideFoothold({ sole, radius: 0.2 } as never, 0.1, level, { x: 0, y: 0, z: 0 }, 0, (p) => p.x >= 0.1);
    assert.ok(found.success);
    if (!found.success) return;
    assert.ok(Math.abs(found.value.position.x - 0.1) < 1e-12 && found.value.position.z === 0);
  });
  test("reports the nominal cause when no site holds", () => {
    const found = findStrideFoothold({ sole, radius: 0 } as never, 0.1, level, { x: 0, y: 0, z: 0 }, 0, () => false);
    assert.equal(found.success, false);
    assert.equal(found.value, null);
    assert.equal(found.errors[0]?.cause, "range");
    assert.equal(found.errors[0]?.reason,
      "no holding foothold found at the sampled sites within 0 m (the grounded nominal sole lies outside the stance range)");
  });
  test("stops after the candidate budget", () => {
    const found = findStrideFoothold({ sole, radius: 100 } as never, 0.1, level, { x: 0, y: 0, z: 0 }, 0, () => false);
    assert.equal(found.success, false);
    assert.equal(found.value, null);
    assert.equal(found.errors[0]?.cause, "search");
    assert.ok(found.errors[0]?.reason.startsWith("foothold search unresolved after 4096 site trials"));
  });
});
