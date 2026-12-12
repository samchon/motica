import { describe, test } from "vitest";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { createWatchArchetype } from "./createWatchArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createWatchArchetype", (): void => {
  test("lays the dial flat on the case, its top toward model -Z", (): void => {
    for (const seed of [1, 2, 3])
      assertArchetypeSurface(requireArchetypeFixture(createWatchArchetype({}, seed)), "face", {
        x: 0,
        y: 0,
        z: -1,
      });
  });
});
