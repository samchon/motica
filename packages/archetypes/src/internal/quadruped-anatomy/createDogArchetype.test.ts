import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieArchetypeError } from "@automovie/interface";

import { createDogArchetype } from "./createDogArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const COLLAR = { width: 0.02, thickness: 0.003, leadLength: 0.6, leadRadius: 0.004 } as const;

function ids(contacts: readonly IAutoMovieAffordance[]): string[] {
  return contacts.map((contact: IAutoMovieAffordance): string => contact.id);
}

describe("createDogArchetype", (): void => {
  test("adds the collar's 32 convex cells beside the barrel's two and leads with the lead contact", (): void => {
    const dog = requireArchetypeFixture(createDogArchetype({ mass: 22, cohort: "pet", collar: COLLAR }, 43));
    assert.ok(dog.convexCells.has("trunk"));
    assert.ok(dog.convexCells.has("hindquarters"));
    assert.equal(dog.convexCells.size, 2 + 32);
    assert.equal(dog.affordances[0]?.id, "lead");
  });

  test("retains an unrepresentable grip alongside independent recipe findings", (): void => {
    for (const mass of [22, 0]) {
      const result: ReturnType<typeof createDogArchetype> = createDogArchetype({
        mass,
        collar: { ...COLLAR, leadRadius: Number.MAX_VALUE },
      });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.deepEqual(
        result.errors.map((error: IAutoMovieArchetypeError): string => error.path).sort(),
        mass === 0 ? ["$input.collar.leadRadius", "$input.mass"] : ["$input.collar.leadRadius"],
      );
    }
  });

  test("keeps a bare dog to its barrel cells without a lead", (): void => {
    const dog = requireArchetypeFixture(createDogArchetype({ mass: 22, cohort: "pet" }, 43));
    assert.deepEqual([...dog.convexCells.keys()].sort(), ["hindquarters", "trunk"]);
    assert.ok(!ids(dog.affordances).includes("lead"));
  });

  test("refuses a nonpositive mass and each nonpositive collar dimension on its field", (): void => {
    const result = createDogArchetype({
      mass: 0,
      collar: { width: 0, thickness: 0, leadLength: 0, leadRadius: 0 },
      tempo: 10,
    });
    assert.equal(result.success, false);
    assert.deepEqual(result.errors.map((error) => error.path).sort(), [
      "$input.collar.leadLength",
      "$input.collar.leadRadius",
      "$input.collar.thickness",
      "$input.collar.width",
      "$input.mass",
      "$input.tempo",
    ]);
  });
});
