import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { INFUSION_STAND } from "./INFUSION_STAND";
import { infusionStandMobilityAidConstruction } from "./infusionStandMobilityAidConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("infusionStandMobilityAidConstruction", (): void => {
  test("rolls on five castors whose base weighs the read base mass", (): void => {
    const model: Extract<ReturnType<typeof infusionStandMobilityAidConstruction>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(infusionStandMobilityAidConstruction({}, 11));
    const { height, width, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      height !== undefined && width !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    assert.ok(nclose(model.properties.mass, mass));
    let base: number = 0;
    let castors: number = 0;
    for (const [id, part] of Object.entries(model.masses)) {
      if (id.startsWith("leg") || id.startsWith("castor")) base += part;
      if (id.startsWith("castor")) ++castors;
    }
    assert.equal(castors, INFUSION_STAND.legs);
    assert.ok(nclose(base, INFUSION_STAND.base, 1e-9), `${base} kg`);
    assert.ok(nclose(archetypeExtent(model, "y").low, 0), "the castors on the floor");
    assert.ok(nclose(archetypeExtent(model, "y").high, height));
    // Five legs reach the drawn spread's radius.
    assert.ok(nclose(archetypeExtent(model, "z").high, width / 2));
  });

  test("hangs the bag at the pole's top and grips the outer tube at its middle", (): void => {
    const model: Extract<ReturnType<typeof infusionStandMobilityAidConstruction>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(infusionStandMobilityAidConstruction({}, 13));
    const { height }: typeof model.dimensions = model.dimensions;
    assert.ok(height !== undefined, "a drawn height");
    const hook: IAutoMovieAffordance = model.affordance("hook");
    assert.equal(hook.kind, "hook");
    assert.ok(vclose(hook.frame.translation, { x: 0, y: height, z: 0 }));
    const tube: ReturnType<typeof archetypeExtent> = archetypeExtent(model, "y", ["outerTube"]);
    assert.ok(nclose(tube.size, INFUSION_STAND.outer));
    assert.ok(
      vclose(model.affordance("grip").frame.translation, {
        x: 0,
        y: (tube.low + tube.high) / 2,
        z: 0,
      }),
    );
  });
});
