import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedLocomotion } from "../../animals/AutoMovieArchetypeQuadrupedLocomotion";
import { deerQuadrupedLocomotionArchetype } from "./deerQuadrupedLocomotionArchetype";

const TROT: readonly AutoMovieArchetypeQuadrupedLocomotion.IClock[] = [
  { speed: 2, stride: 0.8, foreStance: 0.3, hindStance: 0.3 },
];

const GALLOP: readonly AutoMovieArchetypeQuadrupedLocomotion.IClock[] = [
  { speed: 6, stride: 0.5, foreStance: 0.1, hindStance: 0.1 },
];

describe("deerQuadrupedLocomotionArchetype", (): void => {
  test("orders each supplied clock above the walk", (): void => {
    assert.deepEqual(requireArchetypeFixture(deerQuadrupedLocomotionArchetype({ trot: TROT })).order, ["walk", "trot"]);
    assert.deepEqual(requireArchetypeFixture(deerQuadrupedLocomotionArchetype({ gallop: GALLOP })).order, ["walk", "gallop"]);
    assert.deepEqual(
      requireArchetypeFixture(deerQuadrupedLocomotionArchetype({ trot: TROT, gallop: GALLOP })).order,
      ["walk", "trot", "gallop"],
    );
  });

  test("lands the trot's diagonals together and the gallop's four feet apart", (): void => {
    const table: AutoMovieArchetypeQuadrupedGait.ITable = requireArchetypeFixture(deerQuadrupedLocomotionArchetype({
      trot: TROT,
      gallop: GALLOP,
    }));
    const trot: AutoMovieArchetypeQuadrupedGait.IGait | undefined = table.gaits.trot;
    const gallop: AutoMovieArchetypeQuadrupedGait.IGait | undefined = table.gaits.gallop;
    assert.ok(trot !== undefined && gallop !== undefined);
    assert.equal(trot.phases.rightHind, trot.phases.leftFore);
    assert.equal(trot.phases.leftHind, trot.phases.rightFore);
    assert.equal(new Set(Object.values(gallop.phases)).size, 4);
    // Rotary: the hind lead's diagonal fore lands last, the left fore at zero.
    assert.ok(
      gallop.phases.leftHind < gallop.phases.rightHind &&
        gallop.phases.rightHind < gallop.phases.rightFore,
    );
  });
});
