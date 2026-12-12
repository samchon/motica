import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { AutoMovieArchetypeLongTool } from "../../props/AutoMovieArchetypeLongTool";
import { FIELD_IMPLEMENTS_HANDSPIKE } from "./FIELD_IMPLEMENTS_HANDSPIKE";
import { buildTrailHandspikeFieldImplement } from "./buildTrailHandspikeFieldImplement";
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

const H = FIELD_IMPLEMENTS_HANDSPIKE;
// Each taper drawn at its mean diameter.
const FOOT: number = (H.lower + H.largest) / 2;
const LEVER: number = (H.largest + H.upper) / 2;

function handspike() {
  const { builder } = requireArchetypeFixture(prepareLongImplementDraw<"trailHandspike", AutoMovieArchetypeLongTool.Affordance>("trailHandspike", {}, 1));
  buildTrailHandspikeFieldImplement(builder, H.length);
  return builder.build(H.mass);
}

test("draws the conical foot and the lever at their tapers' mean diameters up the read length", (): void => {
  const model = handspike();
  for (const [id, low, high, diameter] of [
    ["foot", 0, H.conical, FOOT],
    ["lever", H.conical, H.length, LEVER],
  ] satisfies [string, number, number, number][]) {
    const y = archetypeExtent(model, "y", [id]);
    close(y.low, low, `${id} low`);
    close(y.high, high, `${id} high`);
    close(archetypeExtent(model, "x", [id]).size, diameter, `${id} diameter`);
  }
});

test("shares the one wood's weight by the two rods' volumes", (): void => {
  const masses = handspike().masses;
  const foot: number = FOOT ** 2 * H.conical;
  const lever: number = LEVER ** 2 * (H.length - H.conical);
  close(part(masses, "foot") / part(masses, "lever"), foot / lever, "foot over lever");
  close(part(masses, "foot") + part(masses, "lever"), H.mass, "total");
});

test("faces the foot down at the origin and holds the lever two-handed over its length", (): void => {
  const model = handspike();
  const face: IAutoMovieAffordance = model.affordance("face");
  near(face.frame.translation, { x: 0, y: 0, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: -1, z: 0 });
  assert.equal(face.direction, "normal");
  const shaft: IAutoMovieAffordance = model.affordance("shaft");
  near(shaft.frame.translation, { x: 0, y: (H.conical + H.length) / 2, z: 0 });
  close(shaft.length ?? NaN, H.length - H.conical, "shaft length");
  close(shaft.aperture ?? NaN, LEVER, "shaft aperture");
});
