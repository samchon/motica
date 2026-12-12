import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeEquineLibertyCue } from "../../animals/AutoMovieArchetypeEquineLibertyCue";
import { restedEquineLibertyArchetype } from "./restedEquineLibertyArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const REST: AutoMovieArchetypeEquineLibertyCue.Rest = {
  loweringSeconds: 2,
  restingSeconds: 3,
  risingSeconds: 1.5,
  restPitch: 4,
  folded: {
    fore: { thirdDegrees: 120, fourthDegrees: 30 },
    hind: { thirdDegrees: -110, fourthDegrees: -20 },
  },
  windows: {
    body: { startShare: 0, endShare: 1 },
    fore: { startShare: 0.25, endShare: 0.75 },
    hind: { startShare: 0.5, endShare: 1 },
  },
};

const BONES: readonly string[] = ["trunk", "hindquarters", "neck", "head", "tail"];

describe("restedEquineLibertyArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create());

  test("lays the floor under the placement in the horse's own frame", (): void => {
    const raised = requireArchetypeFixture(restedEquineLibertyArchetype(
      horse,
      {
        translation: { x: 3, y: 0.5, z: -2 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      REST,
    ));
    assert.equal(raised.floorY, -0.5);
    const sunk = requireArchetypeFixture(restedEquineLibertyArchetype(
      horse,
      {
        translation: { x: 0, y: -0.25, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      REST,
    ));
    assert.equal(sunk.floorY, 0.25);
  });

  test("keeps the authored rest and gives every part and contact its carrier", (): void => {
    const params = requireArchetypeFixture(restedEquineLibertyArchetype(
      horse,
      {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      REST,
    ));
    assert.equal(params.loweringSeconds, 2);
    assert.equal(params.restingSeconds, 3);
    assert.equal(params.risingSeconds, 1.5);
    assert.equal(params.restPitch, 4);
    assert.deepEqual(params.folded, REST.folded);
    assert.deepEqual(params.windows, REST.windows);
    assert.equal(params.parts.length, horse.parts.length);
    assert.equal(params.contacts.length, horse.affordances.length);
    horse.parts.forEach((part, index): void => {
      if (BONES.includes(part.id)) assert.equal(params.parts[index], undefined);
    });
    for (const carrier of params.contacts) assert.ok(carrier === "trunk" || carrier === "neck");
  });
});
