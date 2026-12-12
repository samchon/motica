import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { EQUINE_SADDLE_TREE_STOCK } from "./EQUINE_SADDLE_TREE_STOCK";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("layEquineSaddle", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 95));
  const rig = rigEquineArchetype(horse.dimensions);
  const top: number = rig.back + 0.04;

  test("sets the tree 4 cm over the back, centred on the hitch, a seat's size long", (): void => {
    const seat: number | undefined = horse.dimensions.seatSize;
    assert.ok(seat !== undefined);
    const rise: number = EQUINE_SADDLE_TREE_STOCK.gripRise;
    assert.ok(AutoMovieEngineVector3.distance(horse.affordance("pommel").frame.translation, { x: 0, y: top + rise, z: rig.hitch.z + seat / 2 }) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(horse.affordance("cantle").frame.translation, { x: 0, y: top + rise, z: rig.hitch.z - seat / 2 }) <= 1e-9);
    // The seat's front is the twist's ramp foot, 5 cm ahead of the hitch less the grips' rise and radius.
    const front: number = rig.hitch.z + 0.05 - (EQUINE_SADDLE_TREE_STOCK.gripRise + EQUINE_SADDLE_TREE_STOCK.gripRadius);
    assert.ok(AutoMovieEngineVector3.distance(horse.affordance("seat").frame.translation, { x: 0, y: top, z: front }) <= 1e-9);
  });

  test("rests the rider's feet in the two stirrups, hung below the tree on either side", (): void => {
    assert.deepEqual(horse.affordance("seat").footrests, { left: "leftStirrup", right: "rightStirrup" });
    const left = horse.affordance("leftStirrup").frame.translation;
    const right = horse.affordance("rightStirrup").frame.translation;
    assert.ok(left.x > 0 && right.x < 0);
    assert.ok(Math.abs(left.x + right.x) <= 1e-9 && Math.abs(left.y - right.y) <= 1e-9 && Math.abs(left.z - right.z) <= 1e-9);
    assert.ok(left.y < top);
  });

  test("gives the rider both reins", (): void => {
    const ids: string[] = horse.affordances.map((affordance): string => affordance.id);
    assert.ok(ids.includes("leftRein") && ids.includes("rightRein"));
  });

  test("sets a trick saddle's tree where a riding saddle's is", (): void => {
    const trick = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "trick" }, 95));
    assert.deepEqual(trick.affordance("seat").frame, horse.affordance("seat").frame);
    assert.deepEqual(trick.affordance("pommel").frame, horse.affordance("pommel").frame);
  });
});
