import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionSlot as Slot } from "@automovie/interface";

import { AutoMovieEngineMotionSlot as MotionSlot } from "../index";

describe("AutoMovieEngineMotionSlot.prepareAdmit", () => {
  test("admits touching claims in either order and names overlapping conflicts", () => {
    const admit = prepare(1, Infinity, "seat");
    const first = claim("a", 0, 2);
    const next = claim("b", 2, 3);
    assert.equal(admit([first, next]).success, true);
    assert.equal(admit([next, first]).success, true);
    const overlapping = claim("b", 1, 3);
    const verdict = admit([first, overlapping]);
    assert.ok(!verdict.success && verdict.errors[0]?.cause === "capacity");
    assert.deepEqual(verdict.errors[0]?.conflicts, [first, overlapping]);
  });

  test("sweeps simultaneous windows independently for each declared entity", () => {
    const slot: Slot.IOwned["slot"] = {
      site: "bed", roles: ["seat"], capacity: 1, load: Infinity,
    };
    const admit = MotionSlot.prepareAdmit([{ entity: "cart", slot }, { entity: "van", slot }]);
    const cart = claim("a", 0, 2);
    const van = { ...claim("b", 0, 2), entity: "van" };
    assert.equal(admit([van, cart]).success, true);
    assert.equal(admit([cart, van]).success, true);
  });

  test("admits up to the capacity and reports the extra holder", () => {
    const admit = prepare(3, Infinity, "seat");
    const claims = ["a", "b", "c", "d"].map((holder, index) => claim(holder, index, 5));
    assert.equal(admit(claims.slice(0, 3)).success, true);
    const verdict = admit(claims);
    assert.ok(!verdict.success && verdict.errors[0]?.cause === "capacity");
    assert.strictEqual(verdict.errors[0]?.conflicts?.[3], claims[3]);
  });

  test("checks simultaneous load independently of the holder count", () => {
    const admit = prepare(5, 1000, "load");
    const loads = ["a", "b", "c"].map((holder, index): Slot.IClaim => ({
      ...claim(holder, index, 5), role: "load", weight: 400,
    }));
    assert.equal(admit(loads.slice(0, 2)).success, true);
    const verdict = admit(loads);
    assert.ok(!verdict.success && verdict.errors[0]?.cause === "load");
    assert.deepEqual(verdict.errors[0]?.conflicts, loads);
  });

  test("refuses a missing site and a role the site does not provide", () => {
    const admit = prepare(1, Infinity, "seat");
    const base = claim("a", 0, 1);
    for (const input of [{ ...base, site: "missing" }, { ...base, role: "load" }] as const) {
      const verdict = admit([input]);
      assert.ok(!verdict.success && verdict.errors[0]?.cause === "role");
      assert.strictEqual(verdict.errors[0]?.claim, input);
    }
  });

  test("collects slot role, window, capacity and load errors in one result", () => {
    const verdict = prepare(1, 500, "seat")([
      { ...claim("a", 0, 1), role: "load", end: 0 },
      { ...claim("b", 0, 2), weight: 300 },
      { ...claim("c", 1, 3), weight: 300 },
    ]);
    assert.ok(!verdict.success);
    assert.deepEqual(verdict.errors.map(({ cause, path }) => [cause, path]), [
      ["role", "$input.claims[0].role"],
      ["window", "$input.claims[0].end"],
      ["capacity", "$input.claims[2].start"],
      ["load", "$input.claims[2].weight"],
    ]);
  });
});

function prepare(capacity: number, load: number, role: Slot.Role): ReturnType<typeof MotionSlot.prepareAdmit> {
  return MotionSlot.prepareAdmit([{ entity: "cart", slot: { site: "bed", roles: [role], capacity, load } }]);
}

function claim(holder: string, start: number, end: number): Slot.IClaim {
  return { entity: "cart", site: "bed", role: "seat", start, end, holder: { entity: holder } };
}
