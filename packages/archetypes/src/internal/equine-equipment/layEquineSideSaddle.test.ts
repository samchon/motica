import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { EQUINE_SIDE_SADDLE_HEAD } from "./EQUINE_SIDE_SADDLE_HEAD";
import { EQUINE_SIDE_SADDLE_WIDTH } from "./EQUINE_SIDE_SADDLE_WIDTH";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("layEquineSideSaddle", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "sidesaddle" }, 97));
  const rig = rigEquineArchetype(horse.dimensions);
  const top: number = rig.back + 0.04;
  const size: number = horse.dimensions.seatSize ?? Number.NaN;
  const front: number = rig.hitch.z + size / 2;
  const ids: string[] = horse.affordances.map((affordance): string => affordance.id);

  test("seats the rider sideways from the near side, its line running tailward, the left foot in the stirrup", (): void => {
    const seat = horse.affordance("seat");
    assert.ok(AutoMovieEngineVector3.distance(seat.frame.translation, { x: EQUINE_SIDE_SADDLE_WIDTH / 2, y: top, z: rig.hitch.z - 0.06 }) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(AutoMovieEngineQuaternion.rotateVector(seat.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 0, y: 0, z: -1 }) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(AutoMovieEngineQuaternion.rotateVector(seat.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 }) <= 1e-9);
    assert.ok(seat.depth !== undefined && Math.abs(seat.depth - (EQUINE_SIDE_SADDLE_WIDTH / 2 + 0.02)) <= 1e-12);
    assert.ok(seat.width !== undefined && Math.abs(seat.width - size / 2) <= 1e-12);
    assert.deepEqual(seat.footrests, { left: "leftStirrup" });
    assert.equal(seat.astride, undefined);
  });

  test("raises the fixed head at the front just left of the spine", (): void => {
    const head = horse.affordance("fixedHead");
    assert.ok(AutoMovieEngineVector3.distance(head.frame.translation, { x: EQUINE_SIDE_SADDLE_HEAD.near, y: top + EQUINE_SIDE_SADDLE_HEAD.rise, z: front - 0.02 }) <= 1e-9);
    assert.equal(head.kind, "bar");
  });

  test("curves the leaping head down and forward on the near side, gripped at its middle along its length", (): void => {
    const from = { x: 0.1, y: top - 0.01, z: front - 0.16 };
    const to = { x: 0.17, y: top - 0.06, z: front - 0.08 };
    const head = horse.affordance("leapingHead");
    assert.ok(AutoMovieEngineVector3.distance(head.frame.translation, AutoMovieEngineVector3.prepareLerp(from, to)(0.5)) <= 1e-9);
    assert.ok(head.length !== undefined && Math.abs(head.length - AutoMovieEngineVector3.distance(from, to)) <= 1e-12);
  });

  test("hangs one stirrup, on the near side, and gives both reins", (): void => {
    assert.ok(ids.includes("leftStirrup"));
    assert.ok(!ids.includes("rightStirrup"));
    assert.ok(horse.affordance("leftStirrup").frame.translation.x > 0);
    assert.ok(ids.includes("leftRein") && ids.includes("rightRein"));
  });
});
