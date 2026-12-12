import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createShuttlecockArchetype } from "./createShuttlecockArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** BWF Laws of Badminton, Law 2.2: 16 feathers 62 to 70 mm from the base's top to the tip, their tips on a 58 to 68 mm circle, a 25 to 28 mm base, 4.74 to 5.50 g. */
const SHUTTLE = { corkDiameter: 0.026, featherLength: 0.066, skirtDiameter: 0.062, mass: 0.0051 };

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

function mean(points: readonly IAutoMovieVector3[]): IAutoMovieVector3 {
  return AutoMovieEngineVector3.scale(points.reduce((sum, point) => AutoMovieEngineVector3.add(sum, point), AutoMovieEngineVector3.create(0, 0, 0)), 1 / points.length);
}

describe("createShuttlecockArchetype", (): void => {
  test("sets sixteen feathers on a cork base of the drawn diameter, at the drawn mass", (): void => {
    const shuttle = requireArchetypeFixture(createShuttlecockArchetype(SHUTTLE, 1));
    const feathers = shuttle.shapes().filter((shape) => shape.id.startsWith("feather-"));
    assert.equal(feathers.length, 16);
    near(archetypeExtent(shuttle, "y", ["cork"]).size, SHUTTLE.corkDiameter, 1e-12, "cork diameter");
    near(archetypeExtent(shuttle, "y", ["cork"]).low, 0, 1e-12, "cork on the origin");
    const mass: number | undefined = shuttle.body?.mass;
    assert(mass !== undefined, "mass");
    near(mass, SHUTTLE.mass, 1e-12, "mass");
  });

  test("lays each feather the drawn length from the base's top to its tip, the tips on the drawn circle", (): void => {
    const shuttle = requireArchetypeFixture(createShuttlecockArchetype(SHUTTLE, 1));
    for (const shape of shuttle.shapes()) {
      if (!shape.id.startsWith("feather-")) continue;
      assert(shape.kind === "hull", `${shape.id} hull`);
      assert.deepEqual(shape.transform.rotation, { x: 0, y: 0, z: 0, w: 1 });
      const points: IAutoMovieVector3[] = shape.points.map((p) => AutoMovieEngineVector3.add(shape.transform.position, p));
      const y = archetypeExtent(shuttle, "y", [shape.id]);
      const middle: number = (y.low + y.high) / 2;
      const root = mean(points.filter((p) => p.y < middle));
      const tip = mean(points.filter((p) => p.y >= middle));
      const above: number = (y.high - SHUTTLE.corkDiameter) / (y.high - y.low);
      near(AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(tip, root)) * above, SHUTTLE.featherLength, 1e-9, `${shape.id} length`);
      near(Math.hypot(tip.x, tip.z), SHUTTLE.skirtDiameter / 2, 1e-9, `${shape.id} tip circle`);
    }
  });

  test("points the grip and the strike face down through the cork, which leads in flight", (): void => {
    const shuttle = requireArchetypeFixture(createShuttlecockArchetype(SHUTTLE, 1));
    for (const id of ["grip", "strike"] satisfies ("grip" | "strike")[]) near(AutoMovieArchetypeFrame.axis(shuttle.affordance(id).frame, "y").y, -1, 1e-12, `${id} faces down`);
    assert.equal(shuttle.affordance("grip").aperture, SHUTTLE.corkDiameter);
  });
});
