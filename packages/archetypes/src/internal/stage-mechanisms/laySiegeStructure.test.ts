import assert from "node:assert/strict";
import { test } from "vitest";
import { laySiegeStructure } from "./laySiegeStructure";
import { SIEGE_ARM_ESTIMATES } from "./SIEGE_ARM_ESTIMATES";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeSiegeEngine } from "../../weapons/AutoMovieArchetypeSiegeEngine";
import { createSiegeEngineArchetype } from "./createSiegeEngineArchetype";
import { radiusSiegeStructure } from "./radiusSiegeStructure";
import { SIEGE_ENGINE_UNITS } from "./SIEGE_ENGINE_UNITS";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Drawn = Readonly<Partial<Record<AutoMovieArchetypeSiegeEngine.Dimension, number>>>;

function builder(): AutoMovieArchetypeBuilder<AutoMovieArchetypeSiegeEngine.Affordance, AutoMovieArchetypeSiegeEngine.Dimension> {
  return new AutoMovieArchetypeBuilder({
    name: "siege engine",
    material: "wood",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSiegeEngine.Dimension>("siegeEngine", SIEGE_ENGINE_UNITS, undefined),
  });
}

function drawn(kind: AutoMovieArchetypeSiegeEngine.Kind, seed: number): Drawn {
  return requireArchetypeFixture(createSiegeEngineArchetype({ kind }, seed)).dimensions;
}

function figure(d: Drawn, key: AutoMovieArchetypeSiegeEngine.Dimension): number {
  const value: number | undefined = d[key];
  assert.ok(value !== undefined, key);
  return value;
}

/** The fittings on the arm `laySiegeArm` lays before them, at the radius it admits. */
function structure(d: Drawn, counterweight: boolean) {
  const made = builder();
  const radius: number = radiusSiegeStructure(d, SIEGE_ARM_ESTIMATES);
  made.rod(
    "arm",
    radius,
    { x: 0, y: figure(d, "axleHeight"), z: -figure(d, "shortArm") },
    { x: 0, y: figure(d, "axleHeight"), z: figure(d, "armLength") },
  );
  laySiegeStructure(made, d, SIEGE_ARM_ESTIMATES, counterweight, radius);
  return made.build(500);
}

function rod(engine: ReturnType<typeof structure>, id: string) {
  const part = engine.parts.find((candidate): boolean => candidate.id === id);
  if (part?.geometry.type !== "primitive" || part.geometry.shape.type !== "cylinder" || part.transform === null) assert.fail(id);
  return { radius: part.geometry.shape.radius, height: part.geometry.shape.height, at: part.transform.translation };
}

test("runs the release link from the pin to the long arm's tip held at its cocked angle", (): void => {
  const d: Drawn = drawn("trebuchet", 1);
  const link = rod(structure(d, true), "release-link");
  const angle: number = (-figure(d, "cocked") * Math.PI) / 180;
  const tip = { y: figure(d, "axleHeight") + figure(d, "armLength") * Math.sin(angle), z: figure(d, "armLength") * Math.cos(angle) };
  const pin = { y: SIEGE_ARM_ESTIMATES.beam, z: figure(d, "armLength") };
  assert.ok(Math.abs(link.at.y - (tip.y + pin.y) / 2) <= 1e-12);
  assert.ok(Math.abs(link.at.z - (tip.z + pin.z) / 2) <= 1e-12);
  assert.ok(Math.abs(link.height - Math.hypot(tip.y - pin.y, tip.z - pin.z)) <= 1e-12);
});

test("lifts the crank its winch radius above the shaft and adds the counterweight axle only with a counterweight", (): void => {
  const d: Drawn = drawn("trebuchet", 2);
  const engine = structure(d, true);
  assert.ok(Math.abs(rod(engine, "winch-crank").height - figure(d, "winchRadius")) <= 1e-15);
  assert.equal(rod(engine, "counterweight-axle").at.z, -figure(d, "shortArm"));
  assert.equal(structure(drawn("mangonel", 2), false).parts.some((part): boolean => part.id === "counterweight-axle"), false);
});

test("leaves the release beds a pin's width apart", (): void => {
  const engine = structure(drawn("mangonel", 3), false);
  for (const sign of [-1, 1]) {
    const bed = engine.parts.find((part): boolean => part.id === `release-bed-${sign}`);
    if (bed?.geometry.type !== "primitive" || bed.geometry.shape.type !== "box" || bed.transform === null) assert.fail(`${sign}`);
    assert.ok(Math.abs(Math.abs(bed.transform.translation.x) - bed.geometry.shape.width / 2 - SIEGE_ARM_ESTIMATES.pin.aperture / 2) <= 1e-15, `${sign}`);
  }
});

test("refuses an arm whose swing crosses the floor", (): void => {
  assert.throws((): unknown => structure({ ...drawn("trebuchet", 4), axleHeight: 0.3 }, true), RangeError);
});
