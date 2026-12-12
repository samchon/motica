import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { retreatedEquineEncounter } from "./retreatedEquineEncounter";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

type Id = AutoMovieArchetypeEquine.Affordance;
type D = AutoMovieArchetypeEquine.Dimension;

const HORSE: AutoMovieArchetype<Id, D> = requireArchetypeFixture(AutoMovieArchetypeHorse.create());
const PLAN: AutoMovieArchetypeTrajectory.IPlan = readArchetypeOperation(AutoMovieArchetypeTrajectory.timed(
  "horse",
  [
    { time: 0, x: 0, z: 0 },
    { time: 1, x: 1, z: 0 },
  ],
));

/** A ride whose placement X reads `offset + t`, so each source is visible. */
function ride(
  offset: number,
  duration: number,
  instants: readonly AutoMovieArchetypeRide.IRideInstant[],
): AutoMovieArchetypeRide.IRide<Id, D> {
  function at(t: number): AutoMovieArchetypeRide.ISample<Id, D> {
    const placement: IAutoMovieTransform = {
      translation: { x: offset + t, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    return {
      archetype: HORSE,
      placement,
      trajectory: {
        distance: 0,
        speed: 0,
        progress: 0,
        curvature: 0,
        reverse: false,
        placement,
      },
    };
  }
  return {
    plan: PLAN,
    duration,
    instants,
    at,
    frame: (id: Id, t: number): IAutoMovieTransform =>
      AutoMovieArchetypeFrame.compose(at(t).placement, HORSE.affordance(id).frame),
  };
}

describe("retreatedEquineEncounter", (): void => {
  const before = ride(100, 5, [
    { time: 1, label: "a" },
    { time: 3, label: "b" },
  ]);
  const away = ride(200, 4, [
    { time: 0, label: "c" },
    { time: 2, label: "d" },
  ]);

  test("returns the ride itself without a retreat", (): void => {
    assert.equal(retreatedEquineEncounter(before, undefined), before);
  });

  test("hands over to the retreat's own clock at its start second", (): void => {
    const joined = retreatedEquineEncounter(before, { from: 2, ride: away });
    assert.equal(joined.duration, 6);
    assert.equal(joined.plan, before.plan);
    assert.equal(joined.at(1.5).placement.translation.x, 101.5);
    assert.equal(joined.at(2).placement.translation.x, 200);
    assert.equal(joined.at(5).placement.translation.x, 203);
  });

  test("keeps the ride's instants before the start and shifts the retreat's after it", (): void => {
    const joined = retreatedEquineEncounter(before, { from: 2, ride: away });
    assert.deepEqual(joined.instants, [
      { time: 1, label: "a" },
      { time: 2, label: "c" },
      { time: 4, label: "d" },
    ]);
  });

  test("composes each contact frame on the joined placement", (): void => {
    const joined = retreatedEquineEncounter(before, { from: 2, ride: away });
    const id: Id = "seat";
    assert.deepEqual(joined.frame(id, 1), before.frame(id, 1));
    assert.deepEqual(joined.frame(id, 3), away.frame(id, 1));
  });
});
