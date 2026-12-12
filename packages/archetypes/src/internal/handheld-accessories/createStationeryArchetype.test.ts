import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createStationeryArchetype } from "./createStationeryArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Kind = "clipboard" | "map";

function make(kind: Kind, seed: number): Extract<ReturnType<typeof createStationeryArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] {
  return requireArchetypeFixture(createStationeryArchetype({ kind }, seed));
}

describe("createStationeryArchetype", (): void => {
  test("draws a clipboard and a folded map inside their makers' size and weight", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (
          [
            ["clipboard", "Esselte 56055 and 604037", 0.232, 0.349, 0.003, [0.168, 0.19]],
            ["map", "Michelin folded map", 0.11, 0.25, 0.007, [0.089, 0.09]],
          ] satisfies [Kind, string, number, number, number, [number, number]][]
        ).flatMap(([kind, source, width, length, thickness, mass]) =>
          (
            [
              ["width", [width, width], (s: number) => archetypeExtent(make(kind, s), "x").size],
              ["length", [length, length], (s: number) => archetypeExtent(make(kind, s), "z").size],
              // The grip's aperture is the slab's thickness, read at the pinch.
              ["thickness", [thickness, thickness], (s: number) => make(kind, s).affordance("grip").aperture ?? 0],
              ["mass", mass, (s: number) => make(kind, s).body.mass],
            ] satisfies [string, [number, number], (s: number) => number][]
          ).map(([name, [minimum, maximum], measure]) => ({
            name: `${kind} ${name}`,
            minimum,
            maximum,
            source,
            measure,
          })),
        ),
      ),
      [],
    );
  });

  test("lies flat with its pinch on the far edge and its face on top", (): void => {
    for (const kind of ["clipboard", "map"] satisfies ("clipboard" | "map")[])
      for (const seed of [0, 1, 2]) {
        const slab = make(kind, seed);
        const grip = slab.affordance("grip");
        const height = archetypeExtent(slab, "y");
        assert.ok(Math.abs(height.low) <= 1e-12, `${kind}@${seed}`);
        assert.ok(Math.abs(grip.frame.translation.z - archetypeExtent(slab, "z").high) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs((grip.aperture ?? 0) - height.size) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs((grip.length ?? 0) - archetypeExtent(slab, "x").size) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs(slab.affordance("face").frame.translation.y - height.high) <= 1e-9, `${kind}@${seed}`);
      }
  });
});
