import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { CANE_HANDLE } from "./CANE_HANDLE";
import { caneMobilityAidConstruction } from "./caneMobilityAidConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("caneMobilityAidConstruction", (): void => {
  test("tops the shaft with a forward crook at the drawn height", (): void => {
    const model: Extract<ReturnType<typeof caneMobilityAidConstruction>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(caneMobilityAidConstruction(
      {},
      3,
    ));
    const { height, diameter, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      height !== undefined && diameter !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    const r: number = diameter / 2;
    assert.ok(nclose(model.properties.mass, mass));
    assert.ok(nclose(archetypeExtent(model, "y").low, 0));
    assert.ok(nclose(archetypeExtent(model, "y").high, height));
    assert.ok(nclose(archetypeExtent(model, "z", ["handle"]).low, -r));
    assert.ok(nclose(archetypeExtent(model, "z", ["handle"]).high, CANE_HANDLE));
    assert.ok(nclose(archetypeExtent(model, "x").size, diameter));

    const grip: IAutoMovieAffordance = model.affordance("grip");
    assert.equal(grip.kind, "handle");
    assert.ok(
      vclose(grip.frame.translation, { x: 0, y: height - r, z: (CANE_HANDLE - r) / 2 }),
      "the grip at the crook's middle",
    );
    assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(grip.frame.rotation, UP), UP));
    assert.ok(vclose(model.affordance("tip").frame.translation, { x: 0, y: 0, z: 0 }));
  });
});
