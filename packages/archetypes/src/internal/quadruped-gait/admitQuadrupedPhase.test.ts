import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { admitQuadrupedPhase } from "./admitQuadrupedPhase";

describe("admitQuadrupedPhase", (): void => {
  test("advances the cumulative phase by the cell width over the stride period", (): void => {
    // Dyadic operands keep every sum exact.
    assert.equal(requireArchetypeFixture(admitQuadrupedPhase("dog", 7 / 8, 1 / 2, 2, 3)), 9 / 8);
    assert.equal(requireArchetypeFixture(admitQuadrupedPhase("dog", 0, 1 / 4, 1, 1)), 1 / 4);
  });

  test("admits a whole cycle that ends exactly at the plan's capacity", (): void => {
    assert.equal(requireArchetypeFixture(admitQuadrupedPhase("dog", 2, 1, 1, 3)), 3);
  });

  test("refuses every advance outside one representable cycle per cell", (): void => {
    for (const [label, phase, seconds, stride, cells] of [
      ["more than one cycle in a cell", 0, 5 / 4, 1, 3],
      ["a negative cell width", 1, -1 / 4, 1, 3],
      ["a zero cell width", 1, 0, 1, 3],
      ["a negative previous phase", -1 / 4, 1 / 4, 1, 3],
      ["a plan without cells", 0, 1 / 4, 1, 0],
      ["a quotient that overflows", 0, 1, Number.MIN_VALUE, 3],
      ["an advance the phase cannot represent", 1, Number.EPSILON / 4, 1, 3],
      ["a phase beyond the final cell", 3, 1 / 4, 1, 3],
    ] as const)
      assertArchetypeRefused(
        admitQuadrupedPhase("dog", phase, seconds, stride, cells),
        { archetype: "dog", axis: "gait.phasePlan" },
        label,
      );
  });
});
