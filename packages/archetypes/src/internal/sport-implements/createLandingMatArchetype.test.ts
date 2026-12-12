import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createLandingMatArchetype } from "./createLandingMatArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** The World Athletics high jump landing area, metres, as the Pacific Association USATF 2025 comparison reads it. */
const HIGH_JUMP = { length: 4, width: 6, height: 0.7 };
/** The World Athletics pole vault landing area behind the box, metres, without and with the front pads, from the same comparison. */
const POLE_VAULT = { width: 6, height: 0.8, length: { "without front pads": 6, "with front pads": 8 } };

interface ILandingMatSize {
  length: number;
  width: number;
  height: number;
}

function size(mat: Extract<ReturnType<typeof createLandingMatArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"]): ILandingMatSize {
  return {
    length: archetypeExtent(mat, "z").size,
    width: archetypeExtent(mat, "x").size,
    height: archetypeExtent(mat, "y").size,
  };
}

describe("createLandingMatArchetype", (): void => {
  test("builds the high jump bed at the rule's landing area, resting on the floor", (): void => {
    const mat = requireArchetypeFixture(createLandingMatArchetype({ kind: "highJump" }, 2));
    assert.deepEqual(size(mat), HIGH_JUMP);
    assert.equal(archetypeExtent(mat, "y").low, 0);
    assert.equal(mat.name, "high jump mat");
  });

  test("builds each pole vault layout at the rule's area, the length its layout's", (): void => {
    for (const layout of ["without front pads", "with front pads"] satisfies ("without front pads" | "with front pads")[]) {
      const mat = requireArchetypeFixture(createLandingMatArchetype({ kind: "poleVault", layout }, 2));
      assert.deepEqual(size(mat), { length: POLE_VAULT.length[layout], width: POLE_VAULT.width, height: POLE_VAULT.height });
      assert.equal(mat.name, `pole vault mat ${layout}`);
    }
  });

  test("draws both pole vault layouts from the seed when none is authored", (): void => {
    const lengths: Set<number> = new Set();
    for (let seed: number = 0; seed < 40; ++seed) lengths.add(size(requireArchetypeFixture(createLandingMatArchetype({ kind: "poleVault" }, seed))).length);
    assert.deepEqual([...lengths].sort(), [6, 8]);
  });

  test("lays the landing surface over the whole top", (): void => {
    const mat = requireArchetypeFixture(createLandingMatArchetype({ kind: "poleVault", layout: "with front pads" }, 2));
    const surface = mat.affordance("surface");
    assert.deepEqual(surface.frame.translation, { x: 0, y: POLE_VAULT.height, z: 0 });
    assert.equal(surface.width, POLE_VAULT.width);
    assert.equal(surface.depth, 8);
  });

  test("draws the mass inside each kind's band and refuses a figure off the rule", (): void => {
    for (let seed: number = 0; seed < 30; ++seed) {
      const high: number = requireArchetypeFixture(createLandingMatArchetype({ kind: "highJump" }, seed)).body.mass;
      const pole: number = requireArchetypeFixture(createLandingMatArchetype({ kind: "poleVault" }, seed)).body.mass;
      assert(high >= 250 && high <= 400 && pole >= 450 && pole <= 700, `${high} ${pole}`);
    }
    assertArchetypeRefused(createLandingMatArchetype({ kind: "highJump", height: 0.5 }, 1));
  });
});
