import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { createScenicStandardArchetype } from "./createScenicStandardArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** The stage's positioned-contact tolerance, metres. */
const MILLIMETRE: number = 0.001;

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= MILLIMETRE, `${label}: ${actual} is not ${expected}`);
}

describe("createScenicStandardArchetype", (): void => {
  test("lays every kind's upright face on the standard's outer face", (): void => {
    for (const kind of ["banner", "roundel"] satisfies ("banner" | "roundel")[])
      for (const seed of [1, 2, 3])
        assertArchetypeSurface(
          requireArchetypeFixture(createScenicStandardArchetype({ kind }, seed)),
          "face",
          "upright",
        );
  });

  test("grounds the shaft and grips its clear length below a square or round head", (): void => {
    for (const kind of ["banner", "roundel"] satisfies ("banner" | "roundel")[]) {
      const model = requireArchetypeFixture(createScenicStandardArchetype({ kind, length: 1.7, shaftDiameter: 0.036, headSpan: 0.53, faceDepth: 0.016 }));
      const shapes = model.shapes();
      const shaft = archetypeExtent(shapes, "y", ["shaft"]);
      const panel = archetypeExtent(shapes, "y", ["panel"]);
      const shaftWidth: number = archetypeExtent(shapes, "x", ["shaft"]).size;
      assert.equal(shapes.find((shape): boolean => shape.id === "panel")?.kind, kind === "banner" ? "box" : "hull");
      close(panel.size, 0.53, `${kind} head height`);
      close(archetypeExtent(shapes, "x", ["panel"]).size, 0.53, `${kind} head width`);
      close(archetypeExtent(shapes, "z", ["panel"]).size, 0.016, `${kind} face depth`);
      close(shaft.low, 0, `${kind} grounded`);
      close(shaft.high, 1.7, `${kind} length`);
      close(shaftWidth, 0.036, `${kind} shaft`);
      const grip = model.affordance("grip");
      assert.equal(grip.kind, "handle");
      close(grip.aperture!, shaftWidth, `${kind} grip aperture`);
      close(grip.frame.translation.y - grip.length! / 2, shaft.low, `${kind} grip low end`);
      close(grip.frame.translation.y + grip.length! / 2, panel.low, `${kind} grip high end`);
    }
  });

  test("refuses a head without size", (): void => {
    assertArchetypeRefused(createScenicStandardArchetype({ kind: "roundel", headSpan: 0 }));
  });
});
