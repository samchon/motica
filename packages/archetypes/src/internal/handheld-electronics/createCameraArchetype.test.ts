import { describe, test } from "vitest";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { createCameraArchetype } from "./createCameraArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createCameraArchetype", (): void => {
  test("lays each model's upright screen on the body's back face", (): void => {
    for (const model of ["grIII", "x100vi"] satisfies ("grIII" | "x100vi")[])
      for (const seed of [1, 2, 3])
        assertArchetypeSurface(
          requireArchetypeFixture(createCameraArchetype({ model }, seed)),
          "screen",
          "upright",
        );
  });
});
