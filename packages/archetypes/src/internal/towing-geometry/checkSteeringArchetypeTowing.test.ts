import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { checkSteeringArchetypeTowing } from "./checkSteeringArchetypeTowing";
import type { IArchetypeTowingFront } from "./IArchetypeTowingFront";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A heading whose two links part by the given degrees at each knot.
function heading(times: readonly number[], degrees: readonly number[]) {
  return {
    times,
    at: (t: number) => {
      const k = times.indexOf(t);
      return { x: [(degrees[k]! * Math.PI) / 180, 0], q: null };
    },
  };
}

describe("checkSteeringArchetypeTowing", (): void => {
  const wagon = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "wagon" }));
  const lock = wagon.affordance("frontAxle").travel!;
  const front: IArchetypeTowingFront<AutoMovieArchetypeCart.Affordance> = {
    pivot: wagon.affordance("frontAxle").frame.translation,
    turn: "frontAxle",
  };

  test("reports a missing steering contact without granting a usable interval", (): void => {
    const checked: ReturnType<typeof checkSteeringArchetypeTowing> =
      checkSteeringArchetypeTowing(wagon, { ...front, turn: "leftSpin" }, heading([0, 1], [0, 0]));
    assert.ok(!checked.success);
    assert.equal(checked.value, null);
    assert.equal(checked.errors[0]!.axis, "affordance");
    assert.equal(checked.errors[0]!.value, "leftSpin");
  });

  test("admits a heading that keeps the front axle within its lock at every knot", (): void => {
    const checked = checkSteeringArchetypeTowing(wagon, front, heading([0, 0.5, 1], [0, lock / 2, -(lock - 1)]));
    assert.ok(checked.success);
  });

  test("refuses the heading at the knot that turns the axle furthest past its lock", (): void => {
    const most = lock + 6;
    // The steepest knot is an irregular one, off any fixed step.
    const checked = checkSteeringArchetypeTowing(wagon, front, heading([0, 0.25, 0.3, 1], [0, lock - 1, -most, lock + 2]));
    assert.ok(!checked.success);
    assert.equal(checked.value, 0.25);
    const error = checked.errors[0];
    assert.ok(error !== undefined);
    assert.equal(error.archetype, wagon.archetype);
    assert.equal(error.axis, "front");
    assert.ok(typeof error.value === "number" && Math.abs(error.value - most) < 1e-9);
    assert.deepEqual(error.feasible, { kind: "range", minimum: 0, maximum: lock, unit: "degrees" });
    assert.equal(error.location?.filmTime, 0.3);
  });

  test("checks nothing without a turning front axle", (): void => {
    assert.ok(checkSteeringArchetypeTowing(wagon, null, heading([0, 1], [0, 170])).success);
  });
});
