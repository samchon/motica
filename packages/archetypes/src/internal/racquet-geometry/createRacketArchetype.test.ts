import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createRacketArchetype } from "./createRacketArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const KINDS = ["tennis", "badminton", "squash", "tableTennis", "padel"] satisfies ("tennis" | "badminton" | "squash" | "tableTennis" | "padel")[];

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

function drawn(racket: Extract<ReturnType<typeof createRacketArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"]) {
  const { length, headLength, headWidth, handleLength, gripDiameter } = racket.dimensions;
  assert(length !== undefined && headLength !== undefined && headWidth !== undefined && handleLength !== undefined && gripDiameter !== undefined, "drawn dimensions");
  return { length, headLength, headWidth, handleLength, gripDiameter };
}

describe("createRacketArchetype", (): void => {
  test("runs every kind from the butt at the origin to the head's tip at the drawn length", (): void => {
    for (const kind of KINDS)
      for (const seed of [1, 2, 3]) {
        const racket = requireArchetypeFixture(createRacketArchetype({ kind }, seed));
        const d = drawn(racket);
        near(archetypeExtent(racket, "y", ["head"]).high, d.length, `${kind} ${seed} length`);
        near(archetypeExtent(racket, "y", ["head"]).size, d.headLength, `${kind} ${seed} head length`);
        near(archetypeExtent(racket, "x", ["head"]).size, d.headWidth, `${kind} ${seed} head width`);
        near(archetypeExtent(racket, "y", ["handle"]).high, d.handleLength, `${kind} ${seed} handle`);
        near(archetypeExtent(racket, "x", ["handle"]).size, d.gripDiameter, `${kind} ${seed} grip`);
      }
  });

  test("bridges the handle and the head with a throat only where they do not meet", (): void => {
    for (const kind of KINDS)
      for (const seed of [1, 2, 3]) {
        const racket = requireArchetypeFixture(createRacketArchetype({ kind }, seed));
        const d = drawn(racket);
        assert.equal(racket.parts.some((part) => part.id === "throat"), d.length - d.headLength > d.handleLength, `${kind} ${seed} throat`);
      }
  });

  test("grips the handle at its middle and faces the head's centre forward", (): void => {
    for (const kind of KINDS) {
      const racket = requireArchetypeFixture(createRacketArchetype({ kind }, 4));
      const d = drawn(racket);
      const grip = racket.affordance("grip");
      near(grip.frame.translation.y, d.handleLength / 2, `${kind} grip`);
      assert.equal(grip.length, d.handleLength);
      assert.equal(grip.aperture, d.gripDiameter);
      const face = racket.affordance("face");
      near(face.frame.translation.y, d.length - d.headLength / 2, `${kind} face centre`);
      near(AutoMovieArchetypeFrame.axis(face.frame, "y").z, 1, `${kind} face normal`);
      assert.equal(face.width, d.headWidth);
      assert.equal(face.depth, d.headLength);
    }
  });

  test("names each kind and sounds a table tennis bat as wood", (): void => {
    assert.equal(requireArchetypeFixture(createRacketArchetype({ kind: "tableTennis" }, 1)).acoustic, "wood");
    assert.equal(requireArchetypeFixture(createRacketArchetype({ kind: "tableTennis" }, 1)).name, "table tennis bat");
    assert.equal(requireArchetypeFixture(createRacketArchetype({ kind: "tennis" }, 1)).acoustic, "plastic");
  });

  test("draws the tennis head as a rim and a string bed over a hidden collider", (): void => {
    const racket = requireArchetypeFixture(createRacketArchetype({ kind: "tennis" }, 1));
    for (const id of ["head-rim", "head-strings"]) assert(racket.parts.some((part) => part.id === id), id);
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Reads the support frame, grip size and authored placement from the stock tennis fork.
   * @evidence contracts/development/testing.md#independent-expectations Checks the selected arm slopes toward the left shoulder and the site is absent from the fixed-head table tennis bat.
   */
  test("places the tennis support grip on a solid fork arm", (): void => {
    const tennis = requireArchetypeFixture(createRacketArchetype({ kind: "tennis" }));
    const throat = tennis.affordance("throat");
    const d = drawn(tennis);
    assert.ok(throat.frame.translation.x < 0);
    assert.ok(throat.frame.translation.y > d.handleLength);
    assert.ok(throat.frame.translation.y < d.length - d.headLength);
    const shaft = AutoMovieArchetypeFrame.axis(throat.frame, "x");
    assert.ok(shaft.x < 0 && shaft.y > 0);
    assert.ok(throat.length! > 0 && throat.aperture! > 0);
    assert.ok(!requireArchetypeFixture(createRacketArchetype({ kind: "tableTennis" })).affordances.some(({ id }) => id === "throat"));
  });
});
