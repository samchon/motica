import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { prepareTimingQuadrupedGaitArchetype } from "../quadruped-gait/prepareTimingQuadrupedGaitArchetype";
import { ofQuadrupedTimedRoute } from "../quadruped-gait/ofQuadrupedTimedRoute";
import { rangeQuadrupedGaitArchetype } from "../quadruped-gait/rangeQuadrupedGaitArchetype";
import { QuadrupedRecord } from "./QuadrupedRecord";
import { createQuadrupedRideClock } from "./createQuadrupedRideClock";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createQuadrupedRideClock", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
  const species = QuadrupedRecord(horse).species;
  const withers: number = horse.dimensions.withersHeight ?? Number.NaN;
  const tempo: number = horse.dimensions.tempo ?? 0;
  // From a halt to a 1.5 m/s walk down 10 m and back to a halt.
  const { plan, trajectory } = requireArchetypeFixture(ofQuadrupedTimedRoute(
    species,
    {
      start: { x: 0, z: 0, heading: 0 },
      startSpeed: 0,
      cruise: 1.5,
      endSpeed: 0,
      acceleration: 1,
      deceleration: 1,
      legs: [{ kind: "straight", length: 10 }],
    },
    withers,
    "walk",
  ));
  const clock = (holds?: Parameters<typeof createQuadrupedRideClock>[5]) =>
    createQuadrupedRideClock(species, trajectory, plan, tempo, withers, holds);

  test("runs the hoof clock with the film when nothing holds it, and clamps a state to the plan", (): void => {
    const free = clock();
    assert.equal(free.movingEnd, free.end);
    for (const t of [0, 1.25, free.end / 2, free.end]) {
      assert.equal(free.movingAt(t), t);
      assert.equal(free.filmAt(t), t);
    }
    assert.deepEqual(free.at(free.start - 1), plan.at(free.start));
    assert.deepEqual(free.at(free.end + 1), plan.at(free.end));
  });

  test("stops the hoof clock through a whole hold and maps its seconds back to the film's", (): void => {
    const held = clock([{ start: 2, duration: 1 }]);
    assert.equal(held.movingEnd, held.end - 1);
    assert.equal(held.movingAt(2.5), 2);
    assert.equal(held.movingAt(4), 3);
    for (const t of [0, 1, 2, 3.5, 4, held.end]) assert.ok(Math.abs(held.filmAt(held.movingAt(t)) - t) <= 1e-12, `${t} s`);
  });

  test("slows the hoof clock through a spread hold to the share of the span that still runs", (): void => {
    // Half a second held over 2 s: the clock runs at 1.5 / 2 of the film's rate from 2 s to 4 s.
    const spread = clock([{ start: 2, duration: 0.5, over: 2 }]);
    assert.ok(Math.abs(spread.movingAt(3) - (2 + 0.75)) <= 1e-12);
    assert.ok(Math.abs(spread.movingAt(5) - 4.5) <= 1e-12);
    for (let t: number = 0; t <= 6; t += 0.25) assert.ok(Math.abs(spread.filmAt(spread.movingAt(t)) - t) <= 1e-12, `${t} s`);
  });

  test("refuses a hold without a positive span, and a spread hold whose clock would stop", (): void => {
    for (const hold of [
      { start: 1, duration: 0 },
      { start: 1, duration: -1 },
      { start: 1, duration: 0.5, over: 0 },
      { start: 1, duration: 0, over: 1 },
      { start: 1, duration: 1, over: 1 },
      { start: 1, duration: 2, over: 1 },
    ])
      assert.throws((): unknown => clock([hold]), RangeError, JSON.stringify(hold));
  });

  test("walks a standing departure and a halting arrival on the walk's slowest clock", (): void => {
    const free = clock();
    const slowest: ReturnType<typeof free.timing.walk> = requireArchetypeFixture(
      prepareTimingQuadrupedGaitArchetype(species, "walk", tempo, withers),
    )(
      rangeQuadrupedGaitArchetype(species, "walk", withers).minimum,
    );
    assert.ok(slowest.success);
    assert.equal(free.at(free.start).speed, 0);
    assert.deepEqual(free.timing.walk(free.start), slowest);
    assert.equal(free.at(free.end).speed, 0);
    assert.deepEqual(free.timing.walk(free.end), slowest);
  });
});
