import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEnginePhysics, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMoviePhysicalShape, IAutoMovieRigidTransform } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { createMedalArchetype } from "./createMedalArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createMedalArchetype", (): void => {
  test("hangs the disc from the bottom of its ribbon and wears it on the disc's back", (): void => {
    const model: Extract<ReturnType<typeof createMedalArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createMedalArchetype({}, 19));
    const { ribbon, diameter, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      ribbon !== undefined && diameter !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    assert.ok(nclose(model.properties.mass, mass));
    assert.ok(nclose(archetypeExtent(model, "y", ["ribbon"]).high, 0));
    assert.ok(nclose(archetypeExtent(model, "y", ["ribbon"]).low, -ribbon));
    assert.ok(nclose(archetypeExtent(model, "y", ["disc"]).high, -ribbon));
    assert.ok(nclose(archetypeExtent(model, "y").low, -ribbon - diameter));
    assert.ok(nclose(archetypeExtent(model, "x", ["disc"]).size, diameter));

    const centre: number = -ribbon - diameter / 2;
    const wear: IAutoMovieAffordance = model.affordance("wear");
    assert.ok(vclose(wear.frame.translation, { x: 0, y: centre, z: -0.004 }));
    assert.ok(
      vclose(AutoMovieEngineQuaternion.rotateVector(wear.frame.rotation, UP), {
        x: 0,
        y: 0,
        z: -1,
      }),
    );
    const hold: IAutoMovieAffordance = model.affordance("hold");
    assert.ok(vclose(hold.frame.translation, { x: 0, y: 0.02 - ribbon, z: 0 }));
  });

  test("pinches the ribbon through its thickness 2 cm above its end, clear of the disc, for any ribbon and disc", (): void => {
    const identity: IAutoMovieRigidTransform = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
    const cases: [ribbon: number | undefined, diameter: number | undefined, seed: number | undefined][] = [
      [undefined, undefined, undefined],
      [undefined, undefined, 31],
    ];
    for (const ribbon of [0.4, 0.5]) for (const diameter of [0.07, 0.085]) cases.push([ribbon, diameter, undefined]);
    for (const [ribbon, diameter, seed] of cases) {
      const medal = requireArchetypeFixture(createMedalArchetype(ribbon === undefined || diameter === undefined ? {} : { ribbon, diameter }, seed));
      const label: string = `${ribbon} ${diameter} ${seed}`;
      const shapes: IAutoMoviePhysicalShape[] = medal.shapes();
      const hold: IAutoMovieAffordance = medal.affordance("hold");
      const thickness: number = archetypeExtent(shapes, "z", ["ribbon"]).size;
      const at = hold.frame.translation;
      const distance = (id: string): number =>
        AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shapes.find((shape) => shape.id === id)!)(identity)(at, at);
      assert.ok(nclose(hold.aperture!, thickness, 1e-9), `${label} aperture`);
      assert.ok(nclose(at.y - archetypeExtent(shapes, "y", ["ribbon"]).low, 0.02, 1e-9), `${label} above the end`);
      assert.ok(nclose(distance("ribbon"), -thickness / 2, 1e-9), `${label} mid-thickness`);
      assert.ok(nclose(distance("disc"), 0.02, 1e-9), `${label} clears the disc`);
      assert.ok(nclose(medal.affordance("wear").frame.translation.z, archetypeExtent(shapes, "z", ["disc"]).low, 1e-9), `${label} wear on the disc's back`);
    }
  });
});
