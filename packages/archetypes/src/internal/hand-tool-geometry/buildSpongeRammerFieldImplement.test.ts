import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { AutoMovieArchetypeLongTool } from "../../props/AutoMovieArchetypeLongTool";
import { FIELD_IMPLEMENTS_SPONGE_RAMMER } from "./FIELD_IMPLEMENTS_SPONGE_RAMMER";
import { buildSpongeRammerFieldImplement } from "./buildSpongeRammerFieldImplement";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)), `${label}: ${actual} is not ${expected}`);
}

function part(masses: Readonly<Record<string, number>>, id: string): number {
  const mass: number | undefined = masses[id];
  assert(mass !== undefined, id);
  return mass;
}

const R = FIELD_IMPLEMENTS_SPONGE_RAMMER;
const RADIUS: number = R.staff / 2;
const TOP: number = R.length - R.sponge;

function rammer() {
  const { builder } = requireArchetypeFixture(prepareLongImplementDraw<"spongeRammer", AutoMovieArchetypeLongTool.Affordance>("spongeRammer", {}, 1));
  buildSpongeRammerFieldImplement(builder, R.length, RADIUS, R.mass);
  return builder.build(R.mass);
}

test("stacks the rammer head, the staff and the sponge up the read length", (): void => {
  const model = rammer();
  for (const [id, low, high, diameter] of [
    ["rammer", 0, R.rammer, R.rammerDiameter],
    ["staff", R.rammer, TOP, R.staff],
    ["sponge", TOP, R.length, R.spongeDiameter + 2 * R.loops],
  ] satisfies [string, number, number, number][]) {
    const y = archetypeExtent(model, "y", [id]);
    close(y.low, low, `${id} low`);
    close(y.high, high, `${id} high`);
    close(archetypeExtent(model, "x", [id]).size, diameter, `${id} diameter`);
  }
});

test("weighs the woods by volume and density, ash for the head and staff and elm for the sponge, and adds the wool", (): void => {
  const masses = rammer().masses;
  // Ash 675 kg/m3, elm 560 kg/m3.
  const head: number = 675 * Math.PI * (R.rammerDiameter / 2) ** 2 * R.rammer;
  const staff: number = 675 * Math.PI * RADIUS ** 2 * (TOP - R.rammer);
  const core: number = 560 * Math.PI * (R.spongeDiameter / 2) ** 2 * R.sponge;
  const wood: number = (R.mass - R.wool) / (head + staff + core);
  close(part(masses, "rammer"), wood * head, "rammer");
  close(part(masses, "staff"), wood * staff, "staff");
  close(part(masses, "sponge"), wood * core + R.wool, "sponge");
  close(part(masses, "rammer") + part(masses, "staff") + part(masses, "sponge"), R.mass, "total");
});

test("faces the rammer head down at the origin and the sponge and tip up at the far end", (): void => {
  const model = rammer();
  for (const id of ["face", "rammer"] satisfies ("face" | "rammer")[]) {
    const end: IAutoMovieAffordance = model.affordance(id);
    near(end.frame.translation, { x: 0, y: 0, z: 0 });
    near(AutoMovieEngineQuaternion.rotateVector(end.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: -1, z: 0 });
    assert.equal(end.direction, "normal");
  }
  for (const [id, direction] of [
    ["sponge", "normal"],
    ["tip", "along"],
  ] satisfies ["sponge" | "tip", "normal" | "along"][]) {
    const end: IAutoMovieAffordance = model.affordance(id);
    near(end.frame.translation, { x: 0, y: R.length, z: 0 });
    near(AutoMovieEngineQuaternion.rotateVector(end.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 });
    assert.equal(end.direction, direction);
  }
});

test("holds the bare staff between the rammer head and the sponge", (): void => {
  const shaft: IAutoMovieAffordance = rammer().affordance("shaft");
  near(shaft.frame.translation, { x: 0, y: (R.rammer + TOP) / 2, z: 0 });
  close(shaft.length ?? NaN, TOP - R.rammer, "shaft length");
  assert.equal(shaft.aperture, R.staff);
});
