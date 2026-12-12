import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { GLOVE_THICKNESS } from "./GLOVE_THICKNESS";
import { createGloveArchetype } from "./createGloveArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createGloveArchetype", (): void => {
  for (const kind of ["fielder", "catcher"] satisfies ("fielder" | "catcher")[])
    test(`lays the ${kind}'s glove flat with the hand in at its heel and the pocket on top`, (): void => {
      const model: Extract<ReturnType<typeof createGloveArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createGloveArchetype({ kind }, 21));
      const { width, length, mass }: typeof model.dimensions = model.dimensions;
      assert.ok(
        width !== undefined && length !== undefined && mass !== undefined,
        "every drawn dimension",
      );
      const thick: number = GLOVE_THICKNESS[kind];
      assert.ok(nclose(model.properties.mass, mass));
      assert.ok(nclose(archetypeExtent(model, "x").size, width));
      assert.ok(nclose(archetypeExtent(model, "z").size, length));
      assert.ok(nclose(archetypeExtent(model, "y").low, 0));
      assert.ok(nclose(archetypeExtent(model, "y").high, thick));

      const hand: IAutoMovieAffordance = model.affordance("hand");
      assert.ok(vclose(hand.frame.translation, { x: 0, y: thick / 2, z: -length / 2 }));
      assert.ok(
        vclose(AutoMovieEngineQuaternion.rotateVector(hand.frame.rotation, UP), {
          x: 0,
          y: 0,
          z: -1,
        }),
      );
      const pocket: IAutoMovieAffordance = model.affordance("pocket");
      assert.equal(pocket.kind, "surface");
      assert.ok(vclose(pocket.frame.translation, { x: 0, y: thick, z: 0 }));
    });
});
