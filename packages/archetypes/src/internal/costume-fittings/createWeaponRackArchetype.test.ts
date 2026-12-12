import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { WEAPON_RACK_BASE } from "./WEAPON_RACK_BASE";
import { WEAPON_RACK_POST } from "./WEAPON_RACK_POST";
import { createWeaponRackArchetype } from "./createWeaponRackArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createWeaponRackArchetype", (): void => {
  test("builds the Gladney stand whole to its read width, depth and height", (): void => {
    const model: Extract<ReturnType<typeof createWeaponRackArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(createWeaponRackArchetype({ model: "gladney" }, 2));
    assert.ok(nclose(archetypeExtent(model, "x").size, 0.695));
    assert.ok(nclose(archetypeExtent(model, "z").size, 0.22));
    assert.ok(nclose(archetypeExtent(model, "y").low, 0));
    assert.ok(nclose(archetypeExtent(model, "y").high, 0.66));
    const { mass }: typeof model.dimensions = model.dimensions;
    assert.ok(mass !== undefined && mass >= 8 && mass <= 20, `${mass} kg`);
    assert.ok(nclose(model.properties.mass, mass));
  });

  test("spaces six slots evenly between the posts, each with its rail above", (): void => {
    const model: Extract<ReturnType<typeof createWeaponRackArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(createWeaponRackArchetype({ model: "medievalExtreme" }, 4));
    const inner: number = 0.66 - 2 * WEAPON_RACK_POST;
    const pitch: number = inner / 6;
    for (const k of [1, 2, 3, 4, 5, 6] satisfies (1 | 2 | 3 | 4 | 5 | 6)[]) {
      const x: number = -inner / 2 + (k - 0.5) * pitch;
      const slot: IAutoMovieAffordance = model.affordance(`slot${k}`);
      assert.equal(slot.kind, "surface");
      assert.ok(vclose(slot.frame.translation, { x, y: WEAPON_RACK_BASE, z: 0 }), `slot${k}`);
      const rail: IAutoMovieAffordance = model.affordance(`rail${k}`);
      assert.ok(
        vclose(rail.frame.translation, {
          x,
          y: 0.84 - WEAPON_RACK_POST / 2,
          z: WEAPON_RACK_POST / 2,
        }),
        `rail${k}`,
      );
      const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        rail.frame.rotation,
        UP,
      );
      assert.ok(vclose(out, { x: 0, y: 0, z: 1 }), `rail${k} faces forward`);
    }
    // The outer slots' edges meet the posts' inner faces.
    assert.ok(
      nclose(
        model.affordance("slot1").frame.translation.x - pitch / 2,
        archetypeExtent(model, "x", ["leftPost"]).high,
      ),
    );
    assert.ok(
      nclose(
        model.affordance("slot6").frame.translation.x + pitch / 2,
        archetypeExtent(model, "x", ["rightPost"]).low,
      ),
    );
  });
});
