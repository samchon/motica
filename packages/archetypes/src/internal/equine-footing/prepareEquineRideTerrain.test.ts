import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { readQuadrupedJoints } from "../quadruped-anatomy/readQuadrupedJoints";
import { speciesQuadrupedArchetype } from "../quadruped-anatomy/speciesQuadrupedArchetype";
import { prepareEquineRideTerrain } from "./prepareEquineRideTerrain";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";

describe("prepareEquineRideTerrain", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 89));
  const species = speciesQuadrupedArchetype(horse);
  const rig = readQuadrupedJoints(horse);
  const carriers = ofQuadrupedCarriage(horse, species);
  /** One 10 m leg at 2 m/s, on the given footing. */
  function ride(legs: readonly AutoMovieArchetypeQuadruped.IRideLeg[], footing?: AutoMovieArchetypeQuadruped.IRideTrajectory["footing"]): AutoMovieArchetypeQuadruped.IRideTrajectory {
    return { start: { x: 0, z: 0, heading: 0 }, legs, cruise: 2, acceleration: 1, deceleration: 1, ...(footing === undefined ? {} : { footing }) };
  }
  function prepare(trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory) {
    return prepareEquineRideTerrain(horse, species, trajectory, readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("horse", trajectory)), undefined, rig, true, carriers);
  }

  test("on level ground without footwork, prepares no ground and leaves footholds and the tail alone", (): void => {
    const terrain = requireArchetypeFixture(prepare(ride([{ kind: "straight", length: 10 }])));
    assert.equal(terrain.ground, undefined);
    assert.equal(terrain.footwork.slide, undefined);
    assert.equal(terrain.footwork.backing.size, 0);
    assert.deepEqual(terrain.footwork.instants, []);
    const point = { x: 0.3, y: 0, z: 1.2 };
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) assert.equal(terrain.clear[limb](point), point, limb);
    const placement = readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("horse", ride([{ kind: "straight", length: 10 }]))).at(1).placement;
    assert.equal(terrain.tail(horse, placement), horse);
  });

  test("prepares authored footing, and carries no tail off a bank or scramble", (): void => {
    const terrain = requireArchetypeFixture(prepare(ride([{ kind: "straight", length: 10 }], { planes: [{ id: "floor", origin: { x: 0, y: 0, z: 0 }, x: [-10, 10], z: [-10, 20], slope: { x: 0, z: 0 } }] })));
    assert.ok(terrain.ground !== undefined);
    const placement = readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("horse", ride([{ kind: "straight", length: 10 }]))).at(1).placement;
    assert.equal(terrain.tail(horse, placement), horse);
  });

  test("refuses the footwork prepareEquineFootwork refuses", (): void => {
    const result = prepare(ride([{ kind: "straight", length: 2, equineFootwork: { kind: "rein-back" } }]));
    assert(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ domain, axis }) => ({ domain, axis })), [
      { domain: "archetype", axis: "legs[0].equineFootwork" },
    ]);
  });
});
