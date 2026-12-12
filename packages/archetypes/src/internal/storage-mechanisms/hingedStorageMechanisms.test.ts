import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { hingedStorageMechanisms } from "./hingedStorageMechanisms";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function ids(affordances: readonly IAutoMovieAffordance[]): string[] {
  return affordances.map(({ id }) => id);
}

test("builds a locker with its single door and hat shelf, weighed at its drawn mass", (): void => {
  const locker = requireArchetypeFixture(hingedStorageMechanisms("locker", {}, 7));
  const contacts: string[] = ids(locker.affordances);
  assert.ok(contacts.includes("door") && contacts.includes("shelf1"), contacts.join());
  assert.ok(!contacts.includes("leftDoor"), contacts.join());
  assert.equal(locker.affordance("door").kind, "hinge");
  assert.equal(locker.body.mass, locker.dimensions.mass);
});

test("builds a wardrobe with its pair of doors instead of a locker door", (): void => {
  const wardrobe = requireArchetypeFixture(hingedStorageMechanisms("wardrobe", {}, 7));
  const contacts: string[] = ids(wardrobe.affordances);
  assert.ok(contacts.includes("leftDoor") && contacts.includes("rightDoor"), contacts.join());
  assert.ok(!contacts.includes("door"), contacts.join());
  assert.equal(wardrobe.body.mass, wardrobe.dimensions.mass);
});
