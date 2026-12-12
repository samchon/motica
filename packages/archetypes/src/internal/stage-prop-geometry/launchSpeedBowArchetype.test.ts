import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import { AutoMovieArchetypeBow } from "../../weapons/AutoMovieArchetypeBow";
import { BOW_KOOI } from "./BOW_KOOI";
import { BOW_UNITS } from "./BOW_UNITS";
import { launchSpeedBowArchetype } from "./launchSpeedBowArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12 * Math.max(1, Math.abs(expected)), `${label}: ${actual}, ${expected} expected`);
}

function recurve() {
  const bow = requireArchetypeFixture(AutoMovieArchetypeBow.create({ kind: "recurve" }));
  const draw: number | undefined = bow.dimensions.draw;
  const stroke: number | undefined = bow.affordance("string").travel;
  assert(draw !== undefined && stroke !== undefined, "a recurve reads its draw weight and stroke");
  return { bow, draw, stroke };
}

/** Kooi's virtual mass: the arrow-equivalent mass the limbs and string carry at the efficiency. */
const VIRTUAL: number = (BOW_KOOI.arrow * (1 - BOW_KOOI.efficiency)) / BOW_KOOI.efficiency;

describe("launchSpeedBowArchetype", (): void => {
  test("gives a full draw's speed from the stored energy shared with the virtual mass", (): void => {
    const { bow, draw, stroke } = recurve();
    // Stored energy q·F·s; ½(m + m_v)v² = q·F·s.
    for (const mass of [0.018, 0.025, 0.03])
      near(launchSpeedBowArchetype(bow, mass, stroke), Math.sqrt((2 * BOW_KOOI.recurve * draw * stroke) / (mass + VIRTUAL)), `${mass} kg`);
  });

  test("scales a partial draw's speed as the travel share to the power 1/(2q)", (): void => {
    const { bow, stroke } = recurve();
    const full: number = launchSpeedBowArchetype(bow, 0.02, stroke);
    for (const share of [0.25, 0.5, 0.9])
      near(launchSpeedBowArchetype(bow, 0.02, share * stroke), full * share ** (1 / (2 * BOW_KOOI.recurve)), `share ${share}`);
  });

  test("leaves an arrow at rest from the brace", (): void => {
    const { bow } = recurve();
    assert.equal(launchSpeedBowArchetype(bow, 0.02, 0), 0);
  });

  test("refuses a massless arrow and a travel outside the stroke", (): void => {
    const { bow, stroke } = recurve();
    for (const [mass, travel, axis] of [
      [0, stroke, "mass"],
      [-0.01, stroke, "mass"],
      [0.02, -1e-3, "travel"],
      [0.02, stroke + 1e-3, "travel"],
    ] satisfies [number, number, "mass" | "travel"][])
      assert.throws(
        (): number => launchSpeedBowArchetype(bow, mass, travel),
        (error: unknown): boolean => isArchetypeError(error) && error.axis === axis,
        `${axis} ${mass} ${travel}`,
      );
  });

  test("gives every hand-drawn kind a positive full-draw speed for any positive arrow mass", (): void => {
    for (const kind of ["longbow", "recurve", "horseBow"] as const) {
      const bow = requireArchetypeFixture(AutoMovieArchetypeBow.create({ kind }));
      const stroke: number = bow.affordance("string").travel!;
      for (const mass of [Number.MIN_VALUE, 0.02, Number.MAX_VALUE]) assert.ok(launchSpeedBowArchetype(bow, mass, stroke) > 0, `${kind} ${mass} kg`);
      assert.throws(() => launchSpeedBowArchetype(bow, 0.02, -Number.MIN_VALUE), isArchetypeError);
    }
  });

  test("keeps a representable speed at a vanishing travel where the stored energy underflows", (): void => {
    const { bow, draw, stroke } = recurve();
    const q: number = BOW_KOOI.recurve;
    for (const tiny of [1e-134, 1e-200])
      near(
        launchSpeedBowArchetype(bow, 0.02, tiny),
        ((Math.sqrt(2 * q) * Math.sqrt(draw) * Math.sqrt(stroke)) / Math.sqrt(0.02 + VIRTUAL)) * (tiny / stroke) ** (1 / (2 * q)),
        `travel ${tiny}`,
      );
  });

  test("keeps the full-draw speed of extreme finite forces on reciprocal masses, and refuses a missing or nonpositive force", (): void => {
    const q: number = BOW_KOOI.recurve;
    for (const [force, mass] of [
      [2 ** -1000, Number.MAX_VALUE],
      [Number.MAX_VALUE, Number.MIN_VALUE],
    ] as const) {
      const expected: number = (Math.sqrt(2 * q) * Math.sqrt(force)) / Math.sqrt(mass + VIRTUAL);
      assert.ok(Math.abs(launchSpeedBowArchetype(forced(force), mass, 1) / expected - 1) <= 1e-12, `${force} N`);
      assert.equal(launchSpeedBowArchetype(forced(force), mass, 0), 0);
    }
    for (const draw of [undefined, 0, -1])
      assert.throws(
        () => launchSpeedBowArchetype(forced(draw), 0.02, 0.5),
        (error: unknown): boolean => isArchetypeError(error) && error.axis === "draw",
        `${draw}`,
      );
  });
});

/** A one-box bow declaring only a draw force and a unit string stroke. */
function forced(force: number | undefined): AutoMovieArchetype<AutoMovieArchetypeBow.Affordance, AutoMovieArchetypeBow.Dimension> {
  const draw = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBow.Dimension>("bow", BOW_UNITS, undefined, {});
  if (force !== undefined) draw.derive("draw", force);
  return new AutoMovieArchetypeBuilder<AutoMovieArchetypeBow.Affordance, AutoMovieArchetypeBow.Dimension>({ name: "bow force fixture", material: "composite", draw })
    .box("body", { x: 1, y: 1, z: 1 }, { x: 0, y: 0, z: 0 })
    .affordance({ id: "string", kind: "slider", extent: null, travel: 1, parts: ["body"], frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }) })
    .build(1);
}
