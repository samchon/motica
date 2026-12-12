import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { layerEquineLine } from "./layerEquineLine";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("layerEquineLine", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 105));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 4 }],
  }));
  const times: number[] = [0, ride.duration / 3, ride.duration];
  /** The held run 0.2 m beside where the lead's run hangs on the base ride. */
  function beside(seconds: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(ride.frame("lead", seconds).translation, { x: 0.2, y: 0, z: 0 });
  }

  test("refuses a line without a positive length", (): void => {
    for (const length of [0, -1])
      assertArchetypeRefused(layerEquineLine(ride, "lead", beside, length), { axis: "length", value: length });
  });

  test("keeps the ride's plan, duration and instants", (): void => {
    const lined = requireArchetypeFixture(layerEquineLine(ride, "lead", beside, 10));
    assert.equal(lined.plan, ride.plan);
    assert.equal(lined.duration, ride.duration);
    assert.equal(lined.instants, ride.instants);
  });

  test("moves the lead's run to the held point, every other contact and the placement as ridden", (): void => {
    const lined = requireArchetypeFixture(layerEquineLine(ride, "lead", beside, 10));
    for (const t of times) {
      assert.ok(AutoMovieEngineVector3.distance(lined.frame("lead", t).translation, beside(t)) <= 1e-9, `t = ${t}`);
      assert.deepEqual(lined.at(t).placement, ride.at(t).placement);
      const before = ride.at(t).archetype.parts;
      const after = lined.at(t).archetype.parts;
      assert.equal(after.length, before.length);
      for (const [index, part] of before.entries()) {
        const next = after[index];
        assert.ok(next !== undefined && next.id === part.id);
        if (part.id === "lead") continue;
        assert.deepEqual(next.geometry, part.geometry, part.id);
        if (part.transform !== null && next.transform !== null) {
          assert.ok(AutoMovieEngineVector3.distance(next.transform.translation, part.transform.translation) <= 1e-12, part.id);
          const dot: number =
            next.transform.rotation.x * part.transform.rotation.x +
            next.transform.rotation.y * part.transform.rotation.y +
            next.transform.rotation.z * part.transform.rotation.z +
            next.transform.rotation.w * part.transform.rotation.w;
          assert.ok(Math.abs(Math.abs(dot) - 1) <= 1e-12, part.id);
        }
      }
      assert.deepEqual(lined.frame("seat", t), ride.frame("seat", t));
    }
  });

  test("refuses a held point farther from the halter than the line", (): void => {
    const lined = requireArchetypeFixture(layerEquineLine(
      ride,
      "lead",
      (seconds: number): IAutoMovieVector3 =>
        AutoMovieEngineVector3.add(ride.frame("lead", seconds).translation, { x: 50, y: 0, z: 0 }),
      10,
    ));
    const sample = lined.at(0);
    assert.ok(sample.articulation !== undefined);
    assertArchetypeRefused(sample.articulation, { axis: "held", location: { filmTime: 0 } });
    assert.equal(sample.articulation.value, sample.archetype);
    assert.deepEqual(lined.frame("lead", 0), ride.frame("lead", 0));
  });

  test("reports a selected contact with no line on the sampled model", (): void => {
    const lined = requireArchetypeFixture(layerEquineLine(ride, "seat", beside, 10));
    const sample = lined.at(0);
    assert.ok(sample.articulation !== undefined);
    assertArchetypeRefused(sample.articulation, {
      axis: "span",
      value: "seat",
      location: { filmTime: 0 },
    });
    assert.equal(sample.articulation.value, sample.archetype);
  });
});
