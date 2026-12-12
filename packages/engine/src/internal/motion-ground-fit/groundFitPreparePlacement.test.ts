import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { groundFitPreparePlacement } from "./groundFitPreparePlacement";

const identity = { x: 0, y: 0, z: 0, w: 1 };

describe("groundFitPreparePlacement", () => {
  test("refuses a body without support points", () => {
    const read = groundFitPreparePlacement({ contacts: [] });
    assert.deepEqual(read({ translation: { x: 0, y: 0, z: 0 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } }), {
      success: false,
      value: null,
      errors: [{
        domain: "constraint", kind: "range", severity: "error", path: "$input.contacts", value: 0,
        expected: "at least one support point", reason: "no support point carries the plane",
        fix: "give the plane at least one support point",
      }],
    });
  });
  test("drops a level body onto level ground under its contact centroid", () => {
    const read = groundFitPreparePlacement({ contacts: [{ x: -1, y: -0.5, z: 0 }, { x: 1, y: -0.5, z: 0 }, { x: 0, y: -0.5, z: 2 }] });
    const fit = read({ translation: { x: 4, y: 9, z: -3 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } });
    assert.ok(fit.success);
    if (!fit.success) return;
    const t = fit.value.placement.translation;
    assert.ok(Math.abs(t.x - 4) < 1e-12 && Math.abs(t.y - 0.5) < 1e-12 && Math.abs(t.z + 3) < 1e-12);
  });
  test("reads a live ground in place of the prepared one and copies the scale", () => {
    const read = groundFitPreparePlacement({ contacts: [{ x: 0, y: 0, z: 0 }] });
    const scale = { x: 2, y: 2, z: 2 };
    const fit = read({ translation: { x: 1, y: 0, z: 1 }, rotation: identity, scale }, { height: (): number => 3 });
    assert.ok(fit.success);
    if (!fit.success) return;
    assert.ok(Math.abs(fit.value.placement.translation.y - 3) < 1e-12);
    assert.deepEqual(fit.value.placement.scale, scale);
    assert.notEqual(fit.value.placement.scale, scale);
  });
});
