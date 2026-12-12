import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import { buildStageBladeConstruction } from "./buildStageBladeConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function blade(length: number | undefined, twoHand: boolean, edge?: readonly [number, number]) {
  return requireArchetypeFixture(buildStageBladeConstruction("epee", length === undefined ? {} : { length }, 1, twoHand, (builder, profile): void => {
    builder.ball("marker", profile.guardRadius, { x: profile.shaftRadius, y: profile.gripLength, z: profile.guardDepth });
  }, edge));
}

function solid(archetype: ReturnType<typeof blade>, id: string) {
  const part = archetype.parts.find((candidate): boolean => candidate.id === id);
  if (part?.geometry.type !== "primitive" || part.geometry.shape.type === "box" || part.geometry.shape.type === "plane" || part.transform === null) assert.fail(id);
  return { radius: part.geometry.shape.radius, height: "height" in part.geometry.shape ? part.geometry.shape.height : 0, y: part.transform.translation.y };
}

test("takes the silhouette's display length unless one is given, and refuses one outside 0.55-1.45 m", (): void => {
  assert.equal(blade(undefined, false).dimensions.length, 1.02);
  assert.equal(blade(1.3, false).dimensions.length, 1.3);
  for (const length of [0.5, 1.5]) assert.throws((): unknown => blade(length, false), isArchetypeError, `${length}`);
});

test("runs grip, shaft and end cap end to end with the cap's top at the length", (): void => {
  for (const length of [0.6, 1.02, 1.4]) {
    const sword = blade(length, false);
    const grip = solid(sword, "grip");
    const shaft = solid(sword, "shaft");
    const cap = solid(sword, "endCap");
    assert.ok(Math.abs(grip.y - grip.height / 2) <= 1e-15);
    assert.ok(Math.abs(grip.y + grip.height / 2 - (shaft.y - shaft.height / 2)) <= 1e-15);
    assert.ok(Math.abs(shaft.y + shaft.height / 2 - cap.y) <= 1e-15);
    assert.ok(Math.abs(cap.y + cap.radius - length) <= 1e-15);
    assert.equal(cap.radius, 0.019 * length);
    assert.equal(grip.radius, Math.min(0.016, 0.021 * length));
  }
});

test("hands the decoration the profile scaled by the length", (): void => {
  const marker = blade(1.2, false).parts.find((part): boolean => part.id === "marker");
  if (marker === undefined || marker.transform === null) assert.fail("marker");
  assert.ok(vclose(marker.transform.translation, { x: 0.017 * 1.2, y: 0.17 * 1.2, z: 0.024 * 1.2 }, 1e-15));
});

test("grips with one or both hands as asked and points along +Y at the tip", (): void => {
  assert.equal(blade(1, false).affordance("grip").grip, "power");
  assert.equal(blade(1, true).affordance("grip").grip, "two-hand");
  const point = blade(1, false).affordance("point");
  assert.deepEqual(point.frame.translation, { x: 0, y: 1, z: 0 });
  assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(point.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 }, 1e-12));
});

test("lays an edge on the shaft's front over its share of the length only when one is given", (): void => {
  const sword = blade(1.2, false, [0.25, 0.75]);
  const edge = sword.affordance("edge");
  assert.ok(vclose(edge.frame.translation, { x: 0, y: 0.6, z: 0.017 * 1.2 }, 1e-15));
  assert.ok(Math.abs((edge.length ?? Number.NaN) - 0.6) <= 1e-15);
  assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(edge.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 }, 1e-12));
  assert.equal(blade(1.2, false).affordances.some((affordance): boolean => affordance.id === "edge"), false);
});
