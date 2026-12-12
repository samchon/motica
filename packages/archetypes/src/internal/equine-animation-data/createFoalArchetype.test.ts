import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeFoal } from "../../animals/AutoMovieArchetypeFoal";
import { createFoalArchetype } from "./createFoalArchetype";
import { growthFoalArchetype } from "./growthFoalArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The drawn withers height of a foal, which every foal records. */
function withersHeight(params: AutoMovieArchetypeFoal.IParams, seed: number): number {
  const height: number | undefined = requireArchetypeFixture(createFoalArchetype(params, seed)).dimensions.withersHeight;
  assert.ok(height !== undefined, "withers height");
  return height;
}

describe("createFoalArchetype", (): void => {
  test("stands a newborn at its growth's share of the mature height", (): void => {
    assert.ok(Math.abs(withersHeight({}, 3) - AutoMovieArchetypeFoal.MATURE * growthFoalArchetype(0).withers) <= 1e-12);
  });

  test("grows with age toward a declared mature height", (): void => {
    const age: number = AutoMovieArchetypeFoal.WEANING / 2;
    const height: number = withersHeight({ age, mature: 1.5 }, 3);
    assert.ok(Math.abs(height - 1.5 * growthFoalArchetype(age).withers) <= 1e-12);
    assert.ok(height > withersHeight({ mature: 1.5 }, 3));
  });

  test("builds the same foal from the same parameters and seed", (): void => {
    assert.equal(JSON.stringify(requireArchetypeFixture(createFoalArchetype({ age: 30, id: "colt" }, 7))), JSON.stringify(requireArchetypeFixture(createFoalArchetype({ age: 30, id: "colt" }, 7))));
    assert.equal(requireArchetypeFixture(createFoalArchetype({ id: "colt" }, 7)).id, "colt");
  });

  test("reports age outside birth to weaning beside an independent height error", (): void => {
    for (const age of [-1, AutoMovieArchetypeFoal.WEANING + 1]) {
      const result = createFoalArchetype({ age, mature: 0 });
      assert.equal(result.success, false, `age ${age}`);
      assert.deepEqual(result.errors.map((error) => error.path), [
        "$input.age",
        "$input.mature",
      ]);
    }
  });
});
