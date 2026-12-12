import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { walkerMobilityAidConstruction } from "./walkerMobilityAidConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("walkerMobilityAidConstruction", (): void => {
  test("frames four legs inside the drawn footprint with both grips at the handle height", (): void => {
    const model: Extract<ReturnType<typeof walkerMobilityAidConstruction>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(walkerMobilityAidConstruction({ model: "adult" }, 9));
    const { width, depth, height, diameter, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      width !== undefined &&
        depth !== undefined &&
        height !== undefined &&
        diameter !== undefined &&
        mass !== undefined,
      "every drawn dimension",
    );
    const r: number = diameter / 2;
    assert.ok(nclose(model.properties.mass, mass));
    assert.ok(nclose(archetypeExtent(model, "x").size, width));
    assert.ok(nclose(archetypeExtent(model, "z").size, depth));
    assert.ok(nclose(archetypeExtent(model, "y").low, 0));
    assert.ok(nclose(archetypeExtent(model, "y").high, height));
    // The back stays open for the user to step in.
    assert.ok(archetypeExtent(model, "z", ["front"]).low > 0);

    const x: number = width / 2 - r;
    for (const [id, sx] of [
      ["leftGrip", 1],
      ["rightGrip", -1],
    ] satisfies ["leftGrip" | "rightGrip", number][]) {
      const grip: IAutoMovieAffordance = model.affordance(id);
      assert.equal(grip.kind, "handle");
      assert.ok(vclose(grip.frame.translation, { x: sx * x, y: height - r, z: 0 }), id);
    }
  });
});
