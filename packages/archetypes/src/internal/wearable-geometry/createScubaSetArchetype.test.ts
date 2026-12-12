import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { createScubaSetArchetype } from "./createScubaSetArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createScubaSetArchetype", (): void => {
  test("stands the drawn cylinder off the jacket's back with the first stage on its valve", (): void => {
    const model: Extract<ReturnType<typeof createScubaSetArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createScubaSetArchetype({}, 23));
    const { length, diameter, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      length !== undefined && diameter !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    assert.ok(nclose(model.properties.mass, mass));
    const cylinder: ReturnType<typeof archetypeExtent> = archetypeExtent(model, "y", ["cylinder"]);
    assert.ok(nclose(cylinder.low, -length / 2));
    assert.ok(nclose(cylinder.high, length / 2));
    assert.ok(nclose(archetypeExtent(model, "z", ["cylinder"]).low, 0.02));
    assert.ok(nclose(archetypeExtent(model, "z", ["cylinder"]).size, diameter));
    assert.ok(nclose(archetypeExtent(model, "z", ["jacket"]).high, 0));
    assert.ok(nclose(archetypeExtent(model, "y", ["first-stage"]).low, length / 2 - 0.005));

    const wear: IAutoMovieAffordance = model.affordance("wear");
    assert.ok(vclose(wear.frame.translation, { x: 0, y: 0, z: -0.06 }));
    assert.ok(
      vclose(AutoMovieEngineQuaternion.rotateVector(wear.frame.rotation, UP), {
        x: 0,
        y: 0,
        z: -1,
      }),
      "the back goes in from behind the jacket",
    );
    assert.ok(
      vclose(model.affordance("regulator").frame.translation, {
        x: 0.1,
        y: length / 2 + 0.05,
        z: -0.15,
      }),
    );
  });
});
