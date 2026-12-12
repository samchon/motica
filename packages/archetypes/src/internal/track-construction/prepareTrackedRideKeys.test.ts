import assert from "node:assert/strict";
import { test } from "vitest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefusalReason } from "../test/archetypes/assertArchetypeRefusalReason";
import { prepareTrackedRideKeys } from "./prepareTrackedRideKeys";

const STATIONS: readonly number[] = [0, 2, 4, 6, 8, 10];

test("keys each station crossed strictly between two marks at its linear time", (): void => {
  assert.deepEqual(requireArchetypeFixture(prepareTrackedRideKeys(STATIONS, [{ time: 0, distance: 0 }, { time: 10, distance: 10 }])), [
    { time: 0, distance: 0 },
    { time: 2, distance: 2 },
    { time: 4, distance: 4 },
    { time: 6, distance: 6 },
    { time: 8, distance: 8 },
    { time: 10, distance: 10 },
  ]);
});

test("keys stations in travel order when the car backs up", (): void => {
  assert.deepEqual(requireArchetypeFixture(prepareTrackedRideKeys(STATIONS, [{ time: 0, distance: 10 }, { time: 5, distance: 0 }])), [
    { time: 0, distance: 10 },
    { time: 1, distance: 8 },
    { time: 2, distance: 6 },
    { time: 3, distance: 4 },
    { time: 4, distance: 2 },
    { time: 5, distance: 0 },
  ]);
});

test("adds no key during a dwell", (): void => {
  assert.deepEqual(requireArchetypeFixture(prepareTrackedRideKeys(STATIONS, [{ time: 0, distance: 4 }, { time: 3, distance: 4 }])), [
    { time: 0, distance: 4 },
    { time: 3, distance: 4 },
  ]);
});

test("refuses an interval too short to time its stations apart", (): void => {
  // A fifth of the smallest positive double rounds to zero, onto the first mark's time.
  assertArchetypeRefusalReason(
    prepareTrackedRideKeys(STATIONS, [{ time: 0, distance: 0 }, { time: Number.MIN_VALUE, distance: 10 }]),
    /schedule\[1\] interval cannot represent its rail station keys/,
  );
});
