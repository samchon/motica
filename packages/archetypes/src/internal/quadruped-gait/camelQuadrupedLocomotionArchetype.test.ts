import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { camelQuadrupedLocomotionArchetype } from "./camelQuadrupedLocomotionArchetype";

describe("camelQuadrupedLocomotionArchetype", (): void => {
  test("orders the authored pace above the walk with coincident lateral pairs", (): void => {
    const table: AutoMovieArchetypeQuadrupedGait.ITable = requireArchetypeFixture(camelQuadrupedLocomotionArchetype({
      pace: [{ speed: 3, stride: 0.9, foreStance: 0.3, hindStance: 0.3 }],
    }));
    assert.deepEqual(table.order, ["walk", "pace"]);
    const pace: AutoMovieArchetypeQuadrupedGait.IGait | undefined = table.gaits.pace;
    assert.ok(pace !== undefined);
    // A pace lands each side's fore and hind together, half a stride apart.
    assert.equal(pace.phases.leftHind, pace.phases.leftFore);
    assert.equal(pace.phases.rightHind, pace.phases.rightFore);
    assert.equal(pace.phases.rightFore - pace.phases.leftFore, 0.5);
    assert.deepEqual(pace.change, { type: "speed", speed: 3 });
  });

  test("refuses a pace clock at or below the walk's starting speed", (): void => {
    const declined: ReturnType<typeof camelQuadrupedLocomotionArchetype> = camelQuadrupedLocomotionArchetype({
      pace: [{ speed: 0.5, stride: 0.9, foreStance: 0.3, hindStance: 0.3 }],
    });
    assert.equal(declined.value, null);
    assert.equal(requireArchetypeFinding(declined).axis, "table.gaits.pace.rows");
  });
});
