import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeMovingWalkway } from "../../architecture/AutoMovieArchetypeMovingWalkway";
import { MOVING_WALKWAY_LANDING } from "./MOVING_WALKWAY_LANDING";
import { createMovingWalkwayArchetype } from "./createMovingWalkwayArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;
const PARAMS: AutoMovieArchetypeMovingWalkway.IParams = { length: 40, width: 1.2, handrail: 1 };

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3, label: string): void {
  assert.ok(actual !== undefined && Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= ROUNDING, `${label}: ${JSON.stringify(actual)}`);
}

test("lays the band flush with a landing before its entry comb and after its exit comb", (): void => {
  const walkway = requireArchetypeFixture(createMovingWalkwayArchetype(PARAMS, 3));
  const at = (id: string): IAutoMovieVector3 | undefined => walkway.affordances.find((contact) => contact.id === id)?.frame.translation;
  near(at("entryLanding"), { x: 0, y: 0, z: -MOVING_WALKWAY_LANDING / 2 }, "entry");
  near(at("band"), { x: 0, y: 0, z: 20 }, "band");
  near(at("exitLanding"), { x: 0, y: 0, z: 40 + MOVING_WALKWAY_LANDING / 2 }, "exit");
  assert.equal(walkway.affordances.find(({ id }) => id === "band")?.depth, 40);
});

test("runs a handrail the band's length on each side, outside its edge at the handrail height", (): void => {
  const walkway = requireArchetypeFixture(createMovingWalkwayArchetype(PARAMS, 3));
  const rail: number = 0.6 + AutoMovieArchetypeMovingWalkway.RAIL_OFFSET;
  for (const [id, side] of [["rightHandrail", -1], ["leftHandrail", 1]] satisfies [string, number][]) {
    const handrail = walkway.affordances.find((contact) => contact.id === id);
    assert.ok(handrail !== undefined && handrail.kind === "handle");
    near(handrail.frame.translation, { x: side * rail, y: 1, z: 20 }, id);
    near(AutoMovieEngineQuaternion.rotateVector(handrail.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 0, y: 0, z: 1 }, `${id} line`);
    assert.equal(handrail.length, 40);
  }
});

test("refuses a length outside its band", (): void => {
  assertArchetypeRefused(createMovingWalkwayArchetype({ length: 5 }), { archetype: "movingWalkway", axis: "length", value: 5 });
});
