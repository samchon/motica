import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { warpAdmit } from "./warpAdmit";

describe("warpAdmit", () => {
  const limits = { stretch: 0.25, turn: 30 };
  test("admits a correction within both limits, the limits included", () => {
    const warp = { translation: { x: 3, y: 0, z: 4 }, yaw: -30 };
    assert.deepEqual(warpAdmit(warp, 20, limits), { success: true, value: warp });
  });
  test("refuses a translation longer than stretch times travel", () => {
    const refused = warpAdmit({ translation: { x: 3, y: 0, z: 4 }, yaw: 0 }, 16, limits);
    assert.ok(!refused.success);
    assert.deepEqual(refused.value, { translation: { x: 0, y: 0, z: 0 }, yaw: 0 });
    assert.deepEqual(refused.errors.map(({ cause, asked, limit }) => [cause, asked, limit]), [["stretch", 5, 4]]);
  });
  test("refuses a yaw beyond the turn limit by its magnitude", () => {
    const refused = warpAdmit({ translation: { x: 0, y: 0, z: 0 }, yaw: -45 }, 1, limits);
    assert.ok(!refused.success);
    assert.deepEqual(refused.value, { translation: { x: 0, y: 0, z: 0 }, yaw: 0 });
    assert.deepEqual(refused.errors.map(({ cause, asked, limit }) => [cause, asked, limit]), [["turn", 45, 30]]);
  });
  test("checks the stretch before the turn", () => {
    const refused = warpAdmit({ translation: { x: 0, y: 2, z: 0 }, yaw: 90 }, 1, limits);
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]?.cause, "stretch");
  });
});
