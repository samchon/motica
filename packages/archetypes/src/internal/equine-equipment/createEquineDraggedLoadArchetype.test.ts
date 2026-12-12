import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeDragged } from "../../vehicles/AutoMovieArchetypeDragged";
import { createEquineDraggedLoadArchetype } from "./createEquineDraggedLoadArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("createEquineDraggedLoadArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "harness" }, 23));
  const plough = requireArchetypeFixture(AutoMovieArchetypeDragged.create({ kind: "plough", mass: 65 }));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 1,
    cruise: 1,
    endSpeed: 1,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 6 }],
  }));

  test("follows the harnessed horse with working depth, two traces and driving lines", (): void => {
    const dragged = requireArchetypeFixture(createEquineDraggedLoadArchetype(ride, horse, plough, {
      length: 2.2,
      depth: 0.18,
      lift: 0.15,
      raise: 0.5,
      lifts: [{ from: 2, to: 4 }],
      draught: 800,
      capacity: 1200,
    }));
    assert.equal(dragged.duration, ride.duration);
    const working = requireArchetypeFixture(dragged.at(0.5));
    assert.ok(Math.abs(working.depth - 0.18) <= 1e-12);
    assert.equal(working.traces.length, 2);
    const lifted = requireArchetypeFixture(dragged.at(3));
    assert.ok(lifted.depth < 0);
    const lines = requireArchetypeFixture(dragged.lines(1, AutoMovieEngineVector3.create(0, 1.3, -2)));
    assert.equal(lines.length, 2);
  });

  test("refuses draught exceeding capacity or non-positive trace length", (): void => {
    const capacity = createEquineDraggedLoadArchetype(ride, horse, plough, {
      length: 2.2, draught: 1500, capacity: 1200,
    });
    assert(!capacity.success);
    assert.equal(capacity.value, null);
    assert.deepEqual(capacity.errors.map(({ domain, path, value }) => ({ domain, path, value })), [
      { domain: "archetype", path: "$input.draught", value: 1500 },
    ]);
    const length = createEquineDraggedLoadArchetype(ride, horse, plough, {
      length: 0, draught: 500, capacity: 1200,
    });
    assert(!length.success);
    assert.equal(length.value, null);
    assert.deepEqual(length.errors.map(({ domain, path, value }) => ({ domain, path, value })), [
      { domain: "archetype", path: "$input.length", value: 0 },
    ]);
  });
});
