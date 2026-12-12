import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieServiceNetwork, IAutoMovieConstraintValidation, IAutoMovieWetZone } from "@automovie/interface";

import { serviceEnvironment } from "../test/engine/serviceFixturesInternal/serviceEnvironment";
import { serviceNetwork } from "../test/engine/serviceFixturesInternal/serviceNetwork";
import { withZone } from "../test/engine/serviceFixturesInternal/withZone";

import { validateWetZones } from "./validateWetZones";

const defects = (network: IAutoMovieServiceNetwork): string[][] => {
  const result: IAutoMovieConstraintValidation = validateWetZones({ network, environment: serviceEnvironment() });
  return result.success ? [] : result.errors.map(({ path, expected }): string[] => [path, expected]);
};
const bath = (fields: Partial<IAutoMovieWetZone>): IAutoMovieServiceNetwork =>
  withZone(serviceNetwork(), "bath-zone", (zone: IAutoMovieWetZone): IAutoMovieWetZone => ({ ...zone, ...fields }));

void test("admits the bathhouse zones", (): void => {
  assert.deepEqual(validateWetZones({ network: serviceNetwork(), environment: serviceEnvironment() }), { success: true, value: null });
});

void test("requires a tanked zone to waterproof every boundary, fall and drain", (): void => {
  assert.deepEqual(defects(bath({ membrane: ["bath-hall"] })), [
    ["$input.zones[0].membrane", 'a "wet" zone must waterproof every boundary of space "bath", but "bath-shell" is uncovered'],
  ]);
  assert.deepEqual(defects(bath({ drains: [], slope: 0 })), [
    ["$input.zones[0].drains", 'a "wet" zone must fall to at least one drain'],
    ["$input.zones[0].slope", 'a "wet" zone must fall toward its drains, but its slope was 0'],
  ]);
});

void test("requires a threshold where a zone hands over to a drier space", (): void => {
  assert.deepEqual(defects(bath({ thresholds: [] })), [
    ["$input.zones[0].thresholds", 'boundary "bath-hall" hands a "wet" zone over to drier space "hall" and must be declared a threshold'],
  ]);
});

void test("refuses a negative upturn, an unknown space and an unresolved drain", (): void => {
  assert.deepEqual(defects(bath({ upturn: -1 })), [["$input.zones[0].upturn", "membrane upturn must be >= 0, but was -1"]]);
  assert.deepEqual(defects(bath({ space: "ghost" })), [
    ["$input.zones[0].space", 'wet zone space "ghost" does not resolve in built environment "bathhouse"'],
  ]);
  assert.deepEqual(defects(bath({ drains: ["ghost"] })), [["$input.zones[0].drains[0]", 'wet zone drain "ghost" does not resolve to a service node']]);
});
