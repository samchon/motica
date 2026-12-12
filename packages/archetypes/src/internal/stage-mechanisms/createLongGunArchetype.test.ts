import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { test } from "vitest";
import { createLongGunArchetype } from "./createLongGunArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

function has(gun: Extract<ReturnType<typeof createLongGunArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], id: string): boolean {
  return gun.parts.some((part): boolean => part.id === id) || gun.affordances.some((affordance): boolean => affordance.id === id);
}

test("fits each kind's own action under the drawn total mass", (): void => {
  for (const [kind, action] of [
    ["musket", "ramrod"],
    ["rifle", "boltSlide"],
    ["leverAction", "lever"],
    ["carbine", "buffer-tube"],
    ["shotgun", "wrist"],
  ] satisfies ["musket" | "rifle" | "leverAction" | "carbine" | "shotgun", string][]) {
    const gun = requireArchetypeFixture(createLongGunArchetype({ kind }, 2));
    const mass: number | undefined = gun.dimensions.mass;
    assert.ok(mass !== undefined && mass > 0, kind);
    assert.ok(has(gun, action), `${kind} has ${action}`);
    const sum: number = Object.values(gun.masses).reduce((total: number, part: number): number => total + part, 0);
    assert.ok(Math.abs(sum - mass) <= 1e-9 * mass, kind);
  }
});

test("takes a read model's figures over the bands", (): void => {
  const kar = requireArchetypeFixture(createLongGunArchetype({ kind: "rifle", model: "kar98k" }));
  assert.ok(Math.abs((kar.dimensions.length ?? 0) - 43.5 * INCH) <= 1e-12);
  assert.ok(Math.abs((kar.dimensions.barrel ?? 0) - 23.4 * INCH) <= 1e-12);
  assert.equal(requireArchetypeFixture(createLongGunArchetype({ kind: "carbine", model: "r0979" })).dimensions.mass, 2.95);
});

test("keeps the breech a barrel's length behind the muzzle, the gun's length from the butt", (): void => {
  for (const seed of [0, 5]) {
    const gun = requireArchetypeFixture(createLongGunArchetype({ kind: "musket" }, seed));
    const { length, barrel } = gun.dimensions;
    assert.ok(length !== undefined && barrel !== undefined);
    assert.ok(Math.abs(gun.affordance("bayonet").frame.translation.z - length) <= 1e-12);
    assert.ok(Math.abs(gun.affordance("pan").frame.translation.z - (length - barrel + 0.015)) <= 1e-12);
  }
});

test("lays each kind's sight line from over the breech to over the muzzle, parallel to the bore", (): void => {
  for (const kind of ["musket", "rifle", "leverAction", "carbine", "shotgun"] as const) {
    const gun = requireArchetypeFixture(createLongGunArchetype({ kind }, 3));
    const { length, barrel, sightHeight } = gun.dimensions;
    assert.ok(length !== undefined && barrel !== undefined && sightHeight !== undefined, kind);
    const rear = gun.affordance("sight").frame.translation;
    const front = gun.affordance("frontSight").frame.translation;
    assert.ok(Math.abs(front.z - gun.affordance("muzzle").frame.translation.z) <= 1e-12, `${kind} front over the muzzle`);
    assert.ok(front.z - rear.z > 0.5 * barrel, `${kind} front ahead of the rear`);
    assert.ok(Math.abs(front.y - sightHeight) <= 1e-12 && Math.abs(rear.y - sightHeight) <= 1e-12, `${kind} line at the sight height`);
    assert.equal(front.x, 0, kind);
  }
});

test("draws the same gun for the same seed", (): void => {
  assert.deepEqual(requireArchetypeFixture(createLongGunArchetype({ kind: "shotgun" }, 9)).parts, requireArchetypeFixture(createLongGunArchetype({ kind: "shotgun" }, 9)).parts);
});
