import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { createDiveMaskArchetype } from "./createDiveMaskArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function out(affordance: IAutoMovieAffordance): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(affordance.frame.rotation, UP);
}

describe("createDiveMaskArchetype", (): void => {
  test("sizes the lens to the drawn face, the strap behind it, and seats the face and nose", (): void => {
    const model: Extract<ReturnType<typeof createDiveMaskArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createDiveMaskArchetype(
      { id: "mask" },
      9,
    ));
    const { width, height, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      width !== undefined && height !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    assert.equal(model.id, "mask");
    assert.ok(nclose(model.properties.mass, mass));
    assert.ok(nclose(archetypeExtent(model, "x", ["lens"]).size, width));
    assert.ok(nclose(archetypeExtent(model, "y", ["lens"]).size, height));
    assert.ok(nclose(archetypeExtent(model, "x", ["strap"]).size, width + 0.04));
    assert.ok(archetypeExtent(model, "z", ["strap"]).high < archetypeExtent(model, "z", ["lens"]).low);

    const wear: IAutoMovieAffordance = model.affordance("wear");
    assert.ok(vclose(wear.frame.translation, { x: 0, y: 0, z: -0.02 }));
    assert.ok(vclose(out(wear), { x: 0, y: 0, z: -1 }), "the face goes in from behind");
    const nose: IAutoMovieAffordance = model.affordance("nose");
    assert.ok(vclose(nose.frame.translation, { x: 0, y: -height / 2, z: 0.01 }));
    assert.ok(vclose(out(nose), UP));
  });
});
