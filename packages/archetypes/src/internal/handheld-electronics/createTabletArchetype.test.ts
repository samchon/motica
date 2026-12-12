import { describe, test } from "vitest";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { createTabletArchetype } from "./createTabletArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createTabletArchetype", (): void => {
  test("lays each model's upright screen on the slab's outer face", (): void => {
    for (const model of ["wifi", "cellular"] satisfies ("wifi" | "cellular")[])
      for (const seed of [1, 2, 3])
        assertArchetypeSurface(
          requireArchetypeFixture(createTabletArchetype({ model }, seed)),
          "screen",
          "upright",
        );
  });
});
