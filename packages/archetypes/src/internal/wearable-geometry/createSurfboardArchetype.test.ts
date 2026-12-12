import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { UP } from "../world-axes/UP";
import { createSurfboardArchetype } from "./createSurfboardArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = AutoMovieArchetypeUnits.INCH;

describe("createSurfboardArchetype", (): void => {
  test("builds the 6'0 board to its read length, width and thickness", (): void => {
    const model: Extract<ReturnType<typeof createSurfboardArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createSurfboardArchetype(
      { model: "6'0" },
      41,
    ));
    assert.equal(model.name, "surfboard 6'0");
    assert.ok(nclose(archetypeExtent(model, "z").size, 72 * INCH));
    assert.ok(nclose(archetypeExtent(model, "x").size, 19.18 * INCH));
    assert.ok(nclose(archetypeExtent(model, "y").low, 0));
    assert.ok(nclose(archetypeExtent(model, "y").high, 2.4 * INCH));
    const { mass }: typeof model.dimensions = model.dimensions;
    assert.ok(mass !== undefined && nclose(model.properties.mass, mass));
  });

  test("lays every deck patch on the deck inside the board's outline", (): void => {
    const model: Extract<ReturnType<typeof createSurfboardArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createSurfboardArchetype(
      { model: "5'10" },
      43,
    ));
    const length: number = 70 * INCH;
    const width: number = 18.75 * INCH;
    const thickness: number = 2.36 * INCH;
    const rows: readonly [
      "deck" | "prone" | "leftPalm" | "rightPalm" | "frontStance" | "rearStance",
      IAutoMovieVector3,
    ][] = [
      ["deck", { x: 0, y: thickness, z: 0 }],
      ["prone", { x: 0, y: thickness, z: length / 12 }],
      ["leftPalm", { x: -width / 3, y: thickness, z: -length / 6 }],
      ["rightPalm", { x: width / 3, y: thickness, z: -length / 6 }],
      ["frontStance", { x: 0, y: thickness, z: -length / 5 }],
      ["rearStance", { x: 0, y: thickness, z: length / 5 }],
    ];
    for (const [id, at] of rows) {
      const patch: IAutoMovieAffordance = model.affordance(id);
      assert.equal(patch.kind, "surface", id);
      assert.ok(vclose(patch.frame.translation, at), id);
      assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(patch.frame.rotation, UP), UP), id);
    }
    for (const [id, sign] of [
      ["leftRail", 1],
      ["rightRail", -1],
    ] satisfies ["leftRail" | "rightRail", number][]) {
      const rail: IAutoMovieAffordance = model.affordance(id);
      assert.equal(rail.kind, "ledge");
      assert.ok(vclose(rail.frame.translation, { x: (sign * width) / 2, y: 0, z: 0 }), id);
    }
    assert.ok(
      vclose(model.affordance("rail").frame.translation, {
        x: width / 2,
        y: thickness / 2,
        z: 0,
      }),
    );
  });
});
