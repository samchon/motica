import assert from "node:assert/strict";
import { test } from "vitest";
import { profileEscalatorArchetype } from "./profileEscalatorArchetype";
import { stationEscalatorArchetype } from "./stationEscalatorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// The transition trigonometry and accumulated distances, in metres.
const ROUNDING: number = 128 * Number.EPSILON;

test("places treads from the lower under-turn over both arcs and the straight to the upper under-turn", (): void => {
  // A 30 degree incline on 2 m and 3 m radii with 0.8 m level combs and a 4 m straight.
  const rise: number = 7 - (5 * Math.sqrt(3)) / 2;
  const band = requireArchetypeFixture(profileEscalatorArchetype({
    dimensions: { rise, incline: 30, lowerRadius: 2, upperRadius: 3, level: 2, speed: 0.5, handrail: 1, width: 1 },
  }));
  const run: number = 1.6 + (5 * Math.PI) / 6 + 4;
  const comb: number = 4.1 + 2 * Math.sqrt(3);
  for (const [distance, y, z] of [
    [-0.25, -0.25, 0],
    [0.4, 0, 0.4],
    [0.8 + Math.PI / 3, 2 - Math.sqrt(3), 1.8],
    [0.8 + Math.PI / 3 + 2, 3 - Math.sqrt(3), 1.8 + Math.sqrt(3)],
    [run - 0.8, rise, comb - 0.8],
    [run - 0.4, rise, comb - 0.4],
    [run + 0.25, rise - 0.25, comb],
  ] satisfies [number, number, number][]) {
    const at = stationEscalatorArchetype(band, distance);
    assert.ok(
      Math.max(Math.abs(at.x), Math.abs(at.y - y), Math.abs(at.z - z)) <= ROUNDING,
      `${distance} m: ${JSON.stringify(at)}, not (0, ${y}, ${z})`,
    );
  }
});
