import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { layerEquineTieArchetype } from "./layerEquineTieArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("layerEquineTieArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 19));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 0.5,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 0.5 }],
  }));
  const halterPos = AutoMovieArchetypeFrame.compose(
    ride.at(ride.duration).placement,
    ride.at(ride.duration).archetype.affordance("lead").frame,
  ).translation;
  const ring = AutoMovieEngineVector3.add(halterPos, { x: 0, y: 0.1, z: 0.35 });

  test("records tie and untie instants and keeps the lead within tether while tied", (): void => {
    const tied = requireArchetypeFixture(layerEquineTieArchetype(ride, "lead", 2.0, {
      ring,
      axis: { x: 1, y: 0, z: 0 },
      radius: 0.03,
      tether: 1.5,
      tie: { from: ride.duration, carry: 1, wraps: 2, wrap: 0.5 },
      untie: { from: ride.duration + 4, carry: 1, wraps: 2, wrap: 0.5 },
    }));
    const labels = tied.instants.map((instant) => instant.label);
    assert.ok(labels.includes("tie:start"));
    assert.ok(labels.includes("tie:knot"));
    assert.ok(labels.includes("untie:start"));
    assert.ok(labels.includes("untie:free"));
    assert.equal(tied.duration, ride.duration + 6);
    // While tied (between knotted = duration + 2 and loosed = duration + 4), the span stays within tether.
    const sample = tied.at(ride.duration + 3);
    assert.ok(requireArchetypeFixture(sample.archetype.span("lead")).length <= 1.5);
  });

  test("reports invalid tie parameters and refuses a tether shorter than the knot distance", (): void => {
    assertArchetypeRefused(
        layerEquineTieArchetype(ride, "lead", 2.0, {
          ring,
          axis: { x: 1, y: 0, z: 0 },
          radius: 0,
          tether: 1.5,
          tie: { from: ride.duration, carry: 1, wraps: 1, wrap: 0.5 },
        }),
      { axis: "tie" },
    );
    const shortTether = requireArchetypeFixture(layerEquineTieArchetype(ride, "lead", 2.0, {
      ring: AutoMovieEngineVector3.add(halterPos, { x: 0, y: 0, z: 1.2 }),
      axis: { x: 1, y: 0, z: 0 },
      radius: 0.03,
      tether: 0.4,
      tie: { from: ride.duration, carry: 1, wraps: 1, wrap: 0.5 },
    }));
    const seconds: number = ride.duration + 2;
    const sample = shortTether.at(seconds);
    assert.ok(sample.articulation !== undefined);
    assertArchetypeRefused(sample.articulation, { axis: "tether", location: { filmTime: seconds } });
    assert.equal(sample.articulation.value, sample.archetype);
    assert.deepEqual(shortTether.frame("lead", seconds), ride.frame("lead", seconds));
  });
});
