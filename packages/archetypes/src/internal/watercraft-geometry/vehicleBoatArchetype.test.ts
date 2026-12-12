import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVehicleHull } from "@automovie/interface";

import type { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import { createCanoeArchetype } from "./createCanoeArchetype";
import { createRowboatArchetype } from "./createRowboatArchetype";
import { vehicleBoatArchetype } from "./vehicleBoatArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

describe("vehicleBoatArchetype", (): void => {
  test("floats the hull on its stem, stern and both sides at the waterline", (): void => {
    const hull: IAutoMovieVehicleHull<AutoMovieArchetypeBoat.Affordance> = vehicleBoatArchetype(
      requireArchetypeFixture(createRowboatArchetype({ model: "thamesSkiff" }, 1)),
    );
    assert.equal(hull.type, "hull");
    assert.deepEqual(hull.samples, [
      { x: 0, y: 0, z: 84 * INCH },
      { x: 0, y: 0, z: -84 * INCH },
      { x: 25 * INCH, y: 0, z: 0 },
      { x: -25 * INCH, y: 0, z: 0 },
    ]);
  });

  test("rows a boat with oarlocks on them, lifting the oars as far as their hinges travel", (): void => {
    const rowboat = requireArchetypeFixture(createRowboatArchetype({ model: "thamesSkiff" }, 1));
    const oars = vehicleBoatArchetype(rowboat).oars;
    assert.ok(oars !== undefined, "a rowboat is rowed");
    assert.deepEqual(oars.sweep, ["leftOarlock", "rightOarlock"]);
    assert.deepEqual(oars.lift, ["leftOar", "rightOar"]);
    assert.equal(oars.clear, rowboat.affordance("leftOar").travel);
    assert.equal(oars.stroke, 3);
    assert.deepEqual(oars.rhythm, { slope: 0.0084, intercept: 0.251, minimum: 26, maximum: 36.5 });
  });

  test("gives a boat without oarlocks no oars", (): void => {
    assert.equal(vehicleBoatArchetype(requireArchetypeFixture(createCanoeArchetype({}, 1))).oars, undefined);
  });
});
