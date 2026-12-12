import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { AutoMovieArchetypeLongTool } from "../../props/AutoMovieArchetypeLongTool";
import { FIELD_IMPLEMENTS_WORM } from "./FIELD_IMPLEMENTS_WORM";
import { buildWormFieldImplement } from "./buildWormFieldImplement";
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

const W = FIELD_IMPLEMENTS_WORM;
const COIL: number = W.iron - W.socket;

function worm() {
  const { builder } = requireArchetypeFixture(prepareLongImplementDraw<"worm", AutoMovieArchetypeLongTool.Affordance>("worm", {}, 1));
  buildWormFieldImplement(builder, W.length, W.staff / 2, W.mass);
  return builder.build(W.mass);
}

test("draws the coil, its socket and the staff up the read length", (): void => {
  const model = worm();
  for (const [id, low, high, diameter] of [
    ["coil", 0, COIL, W.circle],
    ["socket", COIL, W.iron, W.socketDiameter],
    ["staff", W.iron, W.length, W.staff],
  ] satisfies [string, number, number, number][]) {
    const y = archetypeExtent(model, "y", [id]);
    close(y.low, low, `${id} low`);
    close(y.high, high, `${id} high`);
    close(archetypeExtent(model, "x", [id]).size, diameter, `${id} diameter`);
  }
});

test("gives the iron its read weight, shared by drawn volume, and the staff the rest", (): void => {
  const masses = worm().masses;
  const coil: number = (W.circle / 2) ** 2 * COIL;
  const socket: number = (W.socketDiameter / 2) ** 2 * W.socket;
  close(part(masses, "coil") + part(masses, "socket"), W.wormMass, "iron");
  close(part(masses, "coil") / part(masses, "socket"), coil / socket, "coil over socket");
  close(part(masses, "staff"), W.mass - W.wormMass, "staff");
});

test("faces the coil end along the axis at the origin and holds the staff above the iron", (): void => {
  const model = worm();
  const face: IAutoMovieAffordance = model.affordance("face");
  near(face.frame.translation, { x: 0, y: 0, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: -1, z: 0 });
  assert.equal(face.direction, "along");
  const shaft: IAutoMovieAffordance = model.affordance("shaft");
  near(shaft.frame.translation, { x: 0, y: (W.iron + W.length) / 2, z: 0 });
  close(shaft.length ?? NaN, W.length - W.iron, "shaft length");
  assert.equal(shaft.aperture, W.staff);
});
