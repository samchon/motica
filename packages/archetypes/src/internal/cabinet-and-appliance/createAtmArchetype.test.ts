import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { createAtmArchetype } from "./createAtmArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createAtmArchetype", (): void => {
  test("lays its upright screen on the cabinet's outer face", (): void => {
    for (const seed of [1, 2, 3])
      assertArchetypeSurface(requireArchetypeFixture(createAtmArchetype({}, seed)), "screen", "upright");
  });

  test("splits the screen's 15 in diagonal on the cabinet's front at z = 0.4 m", (): void => {
    // NCR's 381 mm diagonal: width² + depth² = 381² mm² within 0.5 mm².
    const screen: IAutoMovieAffordance = requireArchetypeFixture(createAtmArchetype({}, 1)).affordance(
      "screen",
    );
    const width: number = (screen.width ?? NaN) * 1000;
    const depth: number = (screen.depth ?? NaN) * 1000;
    assert.ok(Math.abs(width * width + depth * depth - 381 * 381) <= 0.5);
    assert.ok(Math.abs(screen.frame.translation.z - 0.4) <= 1e-9);
  });
});
