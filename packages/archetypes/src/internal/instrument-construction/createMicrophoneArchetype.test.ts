import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createMicrophoneArchetype } from "./createMicrophoneArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** Sennheiser e 835 specification: 180.5 mm long, a 49.2 mm head, a 25.08 mm tail, 330 g. */
const E835 = { length: 0.1805, head: 0.0492, tail: 0.02508, mass: 0.33 };
/** Auray MS-5230F: 36 to 36.2 in low, 63 in (1.6 m) high, a 31 in to 0.8 m boom, legs spread 0.65 m, 2 kg. */
const MS5230F = { low: [0.914, 0.919], high: 1.6, boom: [31 * 0.0254, 0.8], spread: 0.65, mass: 2 } satisfies Record<string, number | [number, number]>;

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

describe("createMicrophoneArchetype", (): void => {
  test("builds the handheld microphone whole at the read length, head and tail, lying on the floor", (): void => {
    const microphone = requireArchetypeFixture(createMicrophoneArchetype({ kind: "handheld" }, 1));
    near(archetypeExtent(microphone, "x").size, E835.length, 1e-12, "length");
    near(archetypeExtent(microphone, "y", ["grille"]).size, E835.head, 1e-12, "head");
    near(archetypeExtent(microphone, "z", ["handle"]).size, E835.tail, 1e-12, "tail");
    near(archetypeExtent(microphone, "y").low, 0, 1e-12, "on the floor");
    assert.equal(microphone.body.mass, E835.mass);
  });

  test("holds the handheld by its handle up to the head and sings into its far end", (): void => {
    const microphone = requireArchetypeFixture(createMicrophoneArchetype({ kind: "handheld" }, 2));
    const grip = microphone.affordance("grip");
    assert.equal(grip.grip, "power");
    near(grip.frame.translation.x, (E835.length - E835.head) / 2, 1e-12, "grip at the handle's middle");
    assert.equal(grip.length, E835.length - E835.head);
    assert.equal(grip.aperture, E835.tail);
    near(microphone.affordance("head").frame.translation.x, archetypeExtent(microphone, "x").high, 1e-12, "head socket at the grille's end");
  });

  test("draws the stand's low height and boom across the read bands", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "stand low height",
          minimum: MS5230F.low[0],
          maximum: MS5230F.low[1],
          source: "Auray MS-5230F",
          measure: (s: number): number => requireArchetypeFixture(createMicrophoneArchetype({ kind: "boomStand" }, s)).affordance("clip").frame.translation.y,
        },
        {
          name: "boom",
          minimum: MS5230F.boom[0],
          maximum: MS5230F.boom[1],
          source: "Auray MS-5230F",
          measure: (s: number): number => requireArchetypeFixture(createMicrophoneArchetype({ kind: "boomStand" }, s)).affordance("clip").frame.translation.z,
        },
      ]),
      [],
    );
  });

  test("stands the tripod on three feet on the spread's circle, one straight back from the boom", (): void => {
    const stand = requireArchetypeFixture(createMicrophoneArchetype({ kind: "boomStand" }, 3));
    const feet: { x: number; z: number }[] = [];
    for (const leg of ["leg-1", "leg-2", "leg-3"]) {
      near(archetypeExtent(stand, "y", [leg]).low, 0, 1e-12, `${leg} on the floor`);
      const x = archetypeExtent(stand, "x", [leg]);
      const z = archetypeExtent(stand, "z", [leg]);
      // The foot is the end farther from the hub on the axis.
      feet.push({ x: Math.abs(x.low) > Math.abs(x.high) ? x.low : x.high, z: Math.abs(z.low) > Math.abs(z.high) ? z.low : z.high });
    }
    const back = feet.find((foot) => foot.z < 0 && Math.abs(foot.x) < 0.02);
    assert(back !== undefined, "one leg runs back along -Z");
    for (const foot of feet) near(Math.hypot(foot.x, foot.z), MS5230F.spread / 2, 0.02, "foot on the spread's circle");
    assert.equal(stand.body.mass, MS5230F.mass);
  });

  test("raises the boom, tube and clip together through the stand's travel to its full height", (): void => {
    const stand = requireArchetypeFixture(createMicrophoneArchetype({ kind: "boomStand", minHeight: 0.916 }, 4));
    const height = stand.affordance("height");
    assert.equal(height.kind, "slider");
    assert(height.travel !== undefined, "height travel");
    near(height.travel, MS5230F.high - 0.916, 1e-12, "travel to 1.6 m");
    assert.deepEqual(height.parts, ["upper-tube", "boom", "clip"]);
    assert.equal(stand.affordance("clip").rides, "height");
    near(archetypeExtent(stand, "y", ["upper-tube"]).high, 0.916, 1e-12, "upper tube up to the boom");
  });

  test("refuses a handheld figure off the read microphone", (): void => {
    assertArchetypeRefused(createMicrophoneArchetype({ kind: "handheld", length: 0.2 }, 1));
  });
});
