import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeLadder } from "../../architecture/AutoMovieArchetypeLadder";
import { createLadderArchetype } from "./createLadderArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const LEANING: AutoMovieArchetypeLadder.IParams = { kind: "leaning", rungs: 8, spacing: 0.3, width: 0.35, rungDiameter: 0.03, mass: 1 };

const dot = (a: IAutoMovieVector3, b: IAutoMovieVector3): number => a.x * b.x + a.y * b.y + a.z * b.z;

test("leans the ladder so its foot stands a quarter of its working length out (OSHA 1926.1053(b)(5)(i))", (): void => {
  const ladder = requireArchetypeFixture(createLadderArchetype(LEANING));
  const rail = ladder.affordance("leftRail");
  assert.equal(rail.length, 9 * 0.3);
  // The rail's axis is its frame's local +X; its run from the floor tops out against the wall at -Z.
  const along = AutoMovieEngineQuaternion.rotateVector(rail.frame.rotation, { x: 1, y: 0, z: 0 });
  assert.ok(Math.abs(-along.z - 0.25) <= 1e-12, `${along.z}`);
  assert.ok(Math.abs(Math.hypot(along.y, along.z) - 1) <= 1e-12);
});

test("spaces the rungs one spacing apart up the rails, the first one spacing off the floor", (): void => {
  const ladder = requireArchetypeFixture(createLadderArchetype(LEANING));
  const at = (k: number): IAutoMovieVector3 => ladder.affordance(`rung${k}`).frame.translation;
  assert.ok(Math.abs(Math.hypot(at(1).x, at(1).y, at(1).z) - 0.3) <= 1e-12);
  for (let k = 2; k <= 8; ++k) {
    const step = { x: at(k).x - at(k - 1).x, y: at(k).y - at(k - 1).y, z: at(k).z - at(k - 1).z };
    assert.ok(Math.abs(Math.hypot(step.x, step.y, step.z) - 0.3) <= 1e-12, `rung ${k}`);
  }
  // Each rung's contact faces out of the ladder's plane.
  const rung = ladder.affordance("rung3");
  const out = AutoMovieEngineQuaternion.rotateVector(rung.frame.rotation, { x: 0, y: 1, z: 0 });
  assert.ok(Math.abs(dot(out, at(3))) <= 1e-12);
  assert.equal(rung.length, 0.35);
  assert.equal(ladder.properties.mass, 8);
});

test("sets the rails outside the rung's clear width", (): void => {
  const ladder = requireArchetypeFixture(createLadderArchetype(LEANING));
  for (const [side, sign] of [["leftRail", 1], ["rightRail", -1]] satisfies ["leftRail" | "rightRail", number][])
    assert.ok(Math.abs(ladder.affordance(side).frame.translation.x - sign * (0.35 / 2 + 0.015)) <= 1e-12, side);
});

test("stands a fixed ladder plumb", (): void => {
  const ladder = requireArchetypeFixture(createLadderArchetype({ kind: "fixed", rungs: 4, spacing: 0.3, width: 0.45, rungDiameter: 0.03, mass: 2 }));
  assert.ok(Math.abs(ladder.affordance("rung4").frame.translation.z) <= 1e-12);
  assert.ok(Math.abs(ladder.affordance("rung4").frame.translation.y - 1.2) <= 1e-12);
});

test("refuses fewer than 2, more than 30 or a fractional number of rungs", (): void => {
  for (const rungs of [1, 31, 2.5])
    assertArchetypeRefused(createLadderArchetype({ ...LEANING, rungs }), { axis: "rungs", feasible: { kind: "range", minimum: 2, maximum: 30, unit: "" } });
});
