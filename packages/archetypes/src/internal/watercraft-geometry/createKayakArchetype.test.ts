import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { createKayakArchetype } from "./createKayakArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

describe("createKayakArchetype", (): void => {
  test("builds the Pungo 120's fixed figures whatever the seed", (): void => {
    for (const seed of [undefined, 1, 7]) {
      const kayak = requireArchetypeFixture(createKayakArchetype({}, seed));
      near(kayak.dimensions.length, 3.66);
      near(kayak.dimensions.beam, 0.74);
      near(kayak.dimensions.cockpitWidth, 0.56);
    }
  });

  test("seats the paddler 0.29 m aft of amidships, at the cushion's front edge", (): void => {
    const seat: IAutoMovieAffordance = requireArchetypeFixture(createKayakArchetype()).affordance("seat");
    near(seat.frame.translation.x, 0);
    near(seat.frame.translation.y, -0.14 + 0.094);
    near(seat.frame.translation.z, -0.29 + 0.16);
    near(seat.width, 0.39);
    near(seat.depth, 0.32);
  });

  test("names its contacts: the seat and both footbraces", (): void => {
    assert.deepEqual(
      requireArchetypeFixture(createKayakArchetype()).affordances.map((site: IAutoMovieAffordance): string => site.id),
      ["seat", "leftFoot", "rightFoot"],
    );
  });
});
