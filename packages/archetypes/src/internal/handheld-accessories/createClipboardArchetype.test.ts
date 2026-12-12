import { describe, test } from "vitest";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { createClipboardArchetype } from "./createClipboardArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createClipboardArchetype", (): void => {
  test("lays each model's face flat on the board, its top toward model -Z", (): void => {
    for (const model of ["56055", "604037"] satisfies ("56055" | "604037")[])
      for (const seed of [1, 2, 3])
        assertArchetypeSurface(requireArchetypeFixture(createClipboardArchetype({ model }, seed)), "face", {
          x: 0,
          y: 0,
          z: -1,
        });
  });
});
