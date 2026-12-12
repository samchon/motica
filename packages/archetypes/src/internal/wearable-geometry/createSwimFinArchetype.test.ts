import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { createSwimFinArchetype } from "./createSwimFinArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createSwimFinArchetype", (): void => {
  test("extends the drawn blade from the foot pocket's toe", (): void => {
    const model: Extract<ReturnType<typeof createSwimFinArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createSwimFinArchetype({}, 31));
    const { width, length, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      width !== undefined && length !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    assert.ok(nclose(model.properties.mass, mass));
    const blade: ReturnType<typeof archetypeExtent> = archetypeExtent(model, "z", ["blade"]);
    assert.ok(nclose(blade.low, 0.26));
    assert.ok(nclose(blade.size, length));
    assert.ok(nclose(archetypeExtent(model, "x", ["blade"]).size, width));
    // The pocket's toe reaches the blade's root.
    assert.ok(nclose(archetypeExtent(model, "z", ["pocket"]).high, 0.26));

    const surface: IAutoMovieAffordance = model.affordance("blade");
    assert.ok(
      vclose(surface.frame.translation, {
        x: 0,
        y: archetypeExtent(model, "y", ["blade"]).high,
        z: 0.26 + length / 2,
      }),
      "the blade's surface lies on its top face",
    );
    const wear: IAutoMovieAffordance = model.affordance("wear");
    assert.ok(vclose(wear.frame.translation, { x: 0, y: 0.07, z: 0.04 }));
    assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(wear.frame.rotation, UP), UP));
  });
});
