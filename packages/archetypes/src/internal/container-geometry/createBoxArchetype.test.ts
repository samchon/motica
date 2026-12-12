import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { BOX_BANDS } from "./BOX_BANDS";
import { createBoxArchetype } from "./createBoxArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

test("draws the carton's size and empty weight inside the read cartons' bands", (): void => {
  assert.deepEqual(
    archetypeBandSweep([
      { name: "width", ...BOX_BANDS.width, measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createBoxArchetype({}, s)), "x", ["box"]).size },
      { name: "height", ...BOX_BANDS.height, measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createBoxArchetype({}, s)), "y", ["box"]).size },
      { name: "depth", ...BOX_BANDS.depth, measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createBoxArchetype({}, s)), "z", ["box"]).size },
      { name: "mass", ...BOX_BANDS.mass, measure: (s: number): number => requireArchetypeFixture(createBoxArchetype({}, s)).body.mass },
    ]),
    [],
  );
});

test("adds its load to the carton's weight up to the 25 kg lifted close to the body, and refuses more or less", (): void => {
  const empty: number = requireArchetypeFixture(createBoxArchetype({}, 3)).body.mass;
  close(requireArchetypeFixture(createBoxArchetype({ load: 25 }, 3)).body.mass, empty + 25, "full");
  assertArchetypeRefused(createBoxArchetype({ load: 25.5 }, 3), { axis: "load" });
  const invalid = createBoxArchetype({ load: -1, width: Number.NaN }, 3);
  assertArchetypeRefused(invalid, { axis: "load", value: -1 });
  assertArchetypeRefused(invalid, { axis: "width", value: Number.NaN });
});

test("takes a plain carton two-handed at the middle of each side wall, palms facing in", (): void => {
  const box = requireArchetypeFixture(createBoxArchetype({ width: 0.44, height: 0.4, depth: 0.4 }, 1));
  for (const [id, sign] of [
    ["left", 1],
    ["right", -1],
  ] satisfies ["left" | "right", number][]) {
    const side: IAutoMovieAffordance = box.affordance(id);
    near(side.frame.translation, { x: sign * 0.22, y: 0.2, z: 0 });
    near(AutoMovieEngineQuaternion.rotateVector(side.frame.rotation, { x: 0, y: 1, z: 0 }), { x: sign, y: 0, z: 0 });
    assert.equal(side.grip, "two-hand");
    assert.equal(side.length, 0.4);
  }
  assert.equal(box.parts.some((part) => part.id === "left-handle"), false);
});

test("mounts round side handles 6.5 cm off the walls when asked", (): void => {
  const box = requireArchetypeFixture(createBoxArchetype({ width: 0.44, height: 0.4, depth: 0.4, sideHandles: true }, 1));
  for (const [id, sign] of [
    ["left", 1],
    ["right", -1],
  ] satisfies ["left" | "right", number][]) {
    const side: IAutoMovieAffordance = box.affordance(id);
    near(side.frame.translation, { x: sign * (0.22 + 0.065), y: 0.2, z: 0 });
    assert.equal(side.grip, "power");
    assert.equal(side.aperture, 0.036);
    assert.equal(side.length, 0.22);
    for (const end of ["-1", "1"]) {
      const mount = archetypeExtent(box, "x", [`${id}-handle-mount-${end}`]);
      close(sign > 0 ? mount.low : -mount.high, 0.22, `${id} mount ${end} on the wall`);
    }
  }
});

test("stacks on its whole top and shows its front face", (): void => {
  const box = requireArchetypeFixture(createBoxArchetype({ width: 0.44, height: 0.4, depth: 0.36 }, 1));
  const top: IAutoMovieAffordance = box.affordance("top");
  near(top.frame.translation, { x: 0, y: 0.4, z: 0 });
  assert.deepEqual(top.extent, [
    { x: -0.22, y: 0, z: -0.18 },
    { x: 0.22, y: 0, z: -0.18 },
    { x: 0.22, y: 0, z: 0.18 },
    { x: -0.22, y: 0, z: 0.18 },
  ]);
  const front: IAutoMovieAffordance = box.affordance("front");
  near(front.frame.translation, { x: 0, y: 0.2, z: 0.18 });
  assert.equal(front.width, 0.44);
  assert.equal(front.depth, 0.4);
});
