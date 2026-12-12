import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertBuildingRefusal } from "./assertBuildingRefusal";
import { buildingDoor } from "./buildingDoor";

const DOOR: AutoMovieArchetypeEnvironment.IBuildingDoorOpening = { id: "door", kind: "door", between: { from: "hall", to: "study" } };
const ID: string = "house/ground/door";

test("divides the door's parts between the fixed frame and the moving leaf", (): void => {
  const door = requireArchetypeFixture(buildingDoor(ID, DOOR, 7));
  assert.equal(door.fixed.id, `${ID}/frame`);
  assert.equal(door.leaf.id, ID);
  const fixed: string[] = door.fixed.parts.map((part): string => part.id);
  const leaf: string[] = door.leaf.parts.map((part): string => part.id);
  assert.ok(fixed.length > 0 && leaf.length > 0);
  assert.deepEqual(
    fixed.filter((id: string): boolean => leaf.includes(id)),
    [],
  );
});

test("keeps only handle and surface affordances on the leaf, without carriers", (): void => {
  const door = requireArchetypeFixture(buildingDoor(ID, DOOR, 7));
  const affordances = door.leaf.affordances ?? [];
  assert.ok(affordances.length > 0);
  for (const affordance of affordances) {
    assert.ok(affordance.kind === "handle" || affordance.kind === "surface", affordance.kind);
    assert.equal(affordance.rides, undefined);
  }
});

test("sits the leaf frame on the threshold, with the clear section inside the frame", (): void => {
  const door = requireArchetypeFixture(buildingDoor(ID, DOOR, 7));
  assert.equal(door.leafFrame.translation.y, 0);
  assert.ok(door.clearWidth > 0 && door.clearWidth < door.width);
  assert.ok(door.clearHeight > 0 && door.clearHeight <= door.height);
  assert.ok(Math.abs(door.clearCenter) + door.clearWidth / 2 <= door.width / 2 + 1e-9);
});

test("states the leaf as a revolute panel about its vertical hinge, open at full travel without a swing", (): void => {
  const door = requireArchetypeFixture(buildingDoor(ID, DOOR, 7));
  const { motion } = door.panel;
  assert.equal(motion.kind, "revolute");
  assert.equal(Math.abs(motion.axis.y), 1);
  assert.equal(motion.min, 0);
  assert.ok(motion.max > 0 && motion.max < Math.PI);
  assert.equal(door.panel.open, motion.max);
  assert.equal(door.clip(AutoMovieEngineQuaternion.identity()), null);
});

test("swings the leaf node from its rest rotation through the authored degrees", (): void => {
  const door = requireArchetypeFixture(buildingDoor(ID, { ...DOOR, swing: { from: 0.5, to: 1.5, degrees: 60 } }, 7));
  assert.ok(nclose(door.panel.open, Math.PI / 3, 1e-12));
  const clip = door.clip(AutoMovieEngineQuaternion.identity());
  assert.ok(clip);
  assert.equal(clip.id, `${ID}/swing`);
  assert.equal(clip.duration, 1.5);
  const [track] = clip.tracks;
  assert.deepEqual(track?.channel, { kind: "node", node: ID, path: "rotation" });
  assert.deepEqual(track?.times, [0.5, 1.5]);
  assert.deepEqual(track?.values.slice(0, 4), [0, 0, 0, 1]);
  // A 60 degree turn has w = cos(30 degrees).
  assert.ok(nclose(Math.abs(track?.values[7] ?? NaN), Math.cos(Math.PI / 6), 1e-12), JSON.stringify(track?.values));
});

test("refuses a swing out of order or beyond the hinge travel", (): void => {
  for (const swing of [
    { from: 1, to: 1, degrees: 60 },
    { from: -1, to: 1, degrees: 60 },
    { from: 0, to: 1, degrees: 0 },
    { from: 0, to: 1, degrees: 180 },
  ])
    assertBuildingRefusal(
      buildingDoor(ID, { ...DOOR, swing }, 7),
      /needs increasing nonnegative shot seconds and a swing within hinge travel below 180 degrees/,
    );
});

test("draws the same door for the same seed", (): void => {
  const first = requireArchetypeFixture(buildingDoor(ID, DOOR, 11));
  const second = requireArchetypeFixture(buildingDoor(ID, DOOR, 11));
  assert.deepEqual(JSON.stringify(first.leaf), JSON.stringify(second.leaf));
});
