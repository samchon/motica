import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareCrankSliderTravel } from "./prepareCrankSliderTravel";
import { prepareCrankSliderTurn } from "./prepareCrankSliderTurn";

describe("prepareCrankSliderTurn", () => {
  test("inverts the travel over the half turn, with and without offset", () => {
    for (const offset of [0, 0.5]) {
      const travel: ReturnType<typeof prepareCrankSliderTravel> = prepareCrankSliderTravel(1, 3, offset);
      const turn: ReturnType<typeof prepareCrankSliderTurn> = prepareCrankSliderTurn(1, 3, offset);
      for (const t of [0.2, 1, 2, 2.9]) {
        const result: ReturnType<typeof turn> = turn(travel(t));
        assert.ok(result.success);
        assert.ok(Math.abs(result.value - t) <= 1e-9, `offset ${offset}, turn ${t}`);
      }
    }
  });

  test("refuses a slider value outside the stroke", () => {
    const turn: ReturnType<typeof prepareCrankSliderTurn> = prepareCrankSliderTurn(1, 3, 0);
    for (const travel of [0.5, -2.5]) {
      const result: ReturnType<typeof turn> = turn(travel);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.match(result.errors[0]!.reason, /outside its stroke/u);
      assert.equal(result.errors[0]!.value, travel);
      assert.deepEqual(result.errors[0]!.feasible, { kind: "range", minimum: -2, maximum: 0, unit: "m" });
    }
  });
});
