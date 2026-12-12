import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { WORN_PROP_DRAW_THIN } from "./WORN_PROP_DRAW_THIN";
import { createHatArchetype } from "./createHatArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createHatArchetype", (): void => {
  test("stands the crown on the brim and seats the head under the crown's inside top", (): void => {
    const model: Extract<ReturnType<typeof createHatArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createHatArchetype({}, 17));
    const { width, depth, height, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      width !== undefined && depth !== undefined && height !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    assert.ok(nclose(model.properties.mass, mass));
    assert.ok(nclose(archetypeExtent(model, "x", ["brim"]).size, width));
    assert.ok(nclose(archetypeExtent(model, "y", ["brim"]).high, WORN_PROP_DRAW_THIN));
    assert.ok(nclose(archetypeExtent(model, "x", ["crown"]).size, depth));
    assert.ok(nclose(archetypeExtent(model, "y").low, 0));
    assert.ok(nclose(archetypeExtent(model, "y").high, height));

    const wear: IAutoMovieAffordance = model.affordance("wear");
    assert.ok(vclose(wear.frame.translation, { x: 0, y: height - WORN_PROP_DRAW_THIN, z: 0 }));
    assert.ok(
      vclose(AutoMovieEngineQuaternion.rotateVector(wear.frame.rotation, UP), {
        x: 0,
        y: -1,
        z: 0,
      }),
      "the head goes in from below",
    );
    const hold: IAutoMovieAffordance = model.affordance("hold");
    assert.ok(
      vclose(hold.frame.translation, {
        x: -(width / 2 - 0.02),
        y: WORN_PROP_DRAW_THIN / 2,
        z: 0,
      }),
      "the pinch takes the brim's edge",
    );
  });
});
