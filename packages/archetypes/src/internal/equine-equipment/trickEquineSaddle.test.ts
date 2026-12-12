import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { EQUINE_SADDLE_SEAT_WIDTH } from "./EQUINE_SADDLE_SEAT_WIDTH";
import { EQUINE_SADDLE_TRICK } from "./EQUINE_SADDLE_TRICK";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("trickEquineSaddle", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "trick" }, 103));
  const rig = rigEquineArchetype(horse.dimensions);
  const top: number = rig.back + 0.04;
  const pommel: number = rig.hitch.z + (horse.dimensions.seatSize ?? Number.NaN) / 2;

  test("raises the horn over the pommel, gripped at its top", (): void => {
    const horn = horse.affordance("horn");
    assert.ok(AutoMovieEngineVector3.distance(horn.frame.translation, { x: 0, y: top + 0.03 + EQUINE_SADDLE_TRICK.horn, z: pommel }) <= 1e-9);
    assert.equal(horn.kind, "handle");
  });

  test("sets a handhold on each side of the horn at the seat's edges", (): void => {
    assert.ok(AutoMovieEngineVector3.distance(horse.affordance("leftHandhold").frame.translation, { x: EQUINE_SADDLE_SEAT_WIDTH / 2, y: top, z: pommel }) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(horse.affordance("rightHandhold").frame.translation, { x: -EQUINE_SADDLE_SEAT_WIDTH / 2, y: top, z: pommel }) <= 1e-9);
  });

  test("hangs a foot strap a strap's length below the tree outside each flank", (): void => {
    for (const [id, sign] of [
      ["leftStrap", 1],
      ["rightStrap", -1],
    ] satisfies ["leftStrap" | "rightStrap", number][]) {
      const strap = horse.affordance(id);
      assert.ok(AutoMovieEngineVector3.distance(strap.frame.translation, { x: sign * (rig.barrel.halfWidth + 0.03), y: top - EQUINE_SADDLE_TRICK.strap, z: pommel }) <= 1e-9, id);
      assert.equal(strap.kind, "stirrup");
      assert.equal(strap.length, EQUINE_SADDLE_TRICK.strap);
    }
  });

  test("stretches the hippodrome strap across the seat at the hitch, its height over the tree", (): void => {
    const hippodrome = horse.affordance("hippodrome");
    assert.ok(AutoMovieEngineVector3.distance(hippodrome.frame.translation, { x: 0, y: top, z: rig.hitch.z }) <= 1e-9);
    assert.equal(hippodrome.width, EQUINE_SADDLE_SEAT_WIDTH);
    assert.equal(hippodrome.length, EQUINE_SADDLE_TRICK.hippodrome);
  });

  test("fits none of it on a plain riding saddle", (): void => {
    const plain = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 103));
    const ids: string[] = plain.affordances.map((affordance): string => affordance.id);
    for (const id of ["horn", "leftHandhold", "rightHandhold", "leftStrap", "rightStrap", "hippodrome"]) assert.ok(!ids.includes(id), id);
  });
});
