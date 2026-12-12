import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { hoofEquineEncounter } from "./hoofEquineEncounter";
import { surfaceEquineEncounter } from "./surfaceEquineEncounter";
import { centerEquineEncounter } from "./centerEquineEncounter";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("hoofEquineEncounter", (): void => {
  const walk = (seed: number, x: number, z: number) => {
    const animal = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare", tempo: 0 }, seed));
    const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(animal, {
      start: { x, z, heading: 0 },
      startSpeed: 0,
      cruise: 0.2,
      endSpeed: 0,
      acceleration: 2,
      deceleration: 2,
      legs: [{ kind: "straight", length: 0.05 }],
    }));
    return ride.at(ride.duration);
  };
  const me = walk(43, 0, 0);
  const other = walk(61, 0.8, 1.6);

  test("aims at the other's region surface, read in the attacker's own model space", (): void => {
    const contact = hoofEquineEncounter(me, other, "barrel", "leftFore");
    const aimed = surfaceEquineEncounter(other, "barrel", centerEquineEncounter(me, "leftForeHumerus"), false);
    assert.ok(AutoMovieEngineVector3.distance(AutoMovieArchetypeFrame.point(me.placement, contact.point), aimed.point) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(AutoMovieEngineQuaternion.rotateVector(me.placement.rotation, contact.normal), aimed.normal) <= 1e-9);
  });

  test("reads the same contact when both horses move together", (): void => {
    const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(-40);
    const motion: IAutoMovieTransform = { translation: { x: -3, y: 0, z: 5 }, rotation: turn, scale: { x: 1, y: 1, z: 1 } };
    const moved = <T extends { placement: IAutoMovieTransform }>(sample: T): T => ({
      ...sample,
      placement: AutoMovieArchetypeFrame.compose(motion, sample.placement),
    });
    const still = hoofEquineEncounter(me, other, "neck", "rightHind");
    const carried = hoofEquineEncounter(moved(me), moved(other), "neck", "rightHind");
    assert.ok(AutoMovieEngineVector3.distance(carried.point, still.point) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(carried.normal, still.normal) <= 1e-9);
  });
});
