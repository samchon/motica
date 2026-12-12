import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { UP } from "../world-axes/UP";
import { WEAPON_LOOP_STRAP } from "./WEAPON_LOOP_STRAP";
import { WEAPON_LOOP_WALL } from "./WEAPON_LOOP_WALL";
import { createWeaponLoopArchetype } from "./createWeaponLoopArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createWeaponLoopArchetype", (): void => {
  test("rings a belt loop's read aperture with four walls and hangs it below the belt strap", (): void => {
    const model: Extract<ReturnType<typeof createWeaponLoopArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(createWeaponLoopArchetype({ kind: "belt", model: "rothco" }, 3));
    const { aperture, length, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      aperture !== undefined && length !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    assert.ok(nclose(aperture, 1.5 * AutoMovieArchetypeUnits.INCH));
    assert.ok(nclose(model.properties.mass, mass));
    // The bore between the side walls is the aperture itself.
    assert.ok(nclose(archetypeExtent(model, "x", ["wallLeft"]).low, aperture / 2));
    assert.ok(nclose(archetypeExtent(model, "x", ["wallRight"]).high, -aperture / 2));
    assert.ok(nclose(archetypeExtent(model, "z", ["wallFront"]).low, aperture / 2));
    assert.ok(nclose(archetypeExtent(model, "z", ["wallBack"]).high, -aperture / 2));
    const span: number = aperture + 2 * WEAPON_LOOP_WALL;
    const strap: number = WEAPON_LOOP_STRAP.belt;
    assert.ok(nclose(archetypeExtent(model, "x").low, -(span / 2 + WEAPON_LOOP_WALL)));
    assert.ok(nclose(archetypeExtent(model, "y").low, 0));
    assert.ok(nclose(archetypeExtent(model, "y").high, length + strap));

    const socket: IAutoMovieAffordance = model.affordance("socket");
    assert.ok(vclose(socket.frame.translation, { x: 0, y: length, z: 0 }));
    const belt: IAutoMovieAffordance = model.affordance("belt");
    assert.equal(belt.kind, "hook");
    assert.ok(
      vclose(belt.frame.translation, {
        x: -(span / 2 + WEAPON_LOOP_WALL),
        y: length + strap,
        z: 0,
      }),
    );
    const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      belt.frame.rotation,
      UP,
    );
    assert.ok(vclose(out, { x: -1, y: 0, z: 0 }), "the hook faces the wearer");
  });

  test("straps a back sleeve along its middle, within its own length", (): void => {
    const model: Extract<ReturnType<typeof createWeaponLoopArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(createWeaponLoopArchetype({ kind: "back" }, 5));
    const { aperture, length }: typeof model.dimensions = model.dimensions;
    assert.ok(aperture !== undefined && length !== undefined, "every drawn dimension");
    assert.ok(aperture >= 0.075 && aperture <= 0.09, `${aperture} m`);
    assert.ok(nclose(archetypeExtent(model, "y").high, length));
    const strap: ReturnType<typeof archetypeExtent> = archetypeExtent(model, "y", ["strap"]);
    assert.ok(nclose(strap.size, WEAPON_LOOP_STRAP.back));
    assert.ok(nclose((strap.low + strap.high) / 2, length / 2));
    assert.ok(nclose(model.affordance("belt").frame.translation.y, length / 2));
  });
});
