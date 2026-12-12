import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMoviePhysicalShape } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { createDeckArchetype } from "./createDeckArchetype";

// ISO 5480 as the bands read it: toprail top 1 m, toprail 34 mm, lower rails
// 19 mm, lowest opening 230 mm, upper openings 380 mm, stanchions 60 x 15 mm
// at most 1.5 m apart.
function near(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) <= 1e-12;
}

function shape(
  shapes: readonly IAutoMoviePhysicalShape[],
  id: string,
): IAutoMoviePhysicalShape {
  const found: IAutoMoviePhysicalShape | undefined = shapes.find(
    (candidate: IAutoMoviePhysicalShape): boolean => candidate.id === id,
  );
  assert.ok(found !== undefined, id);
  return found;
}

describe("createDeckArchetype", (): void => {
  test("spans the walking surface between the two stanchions' inner faces", (): void => {
    const deck = requireArchetypeFixture(createDeckArchetype({ length: 4, beam: 1.4 }));
    const surface: IAutoMovieAffordance = deck.affordance("deck");
    assert.equal(surface.kind, "surface");
    // 1.4 m of beam less a 60 mm stanchion on each side.
    const width: number | undefined = surface.width;
    assert.ok(width !== undefined, "the deck states its width");
    assert.ok(near(width, 1.28));
    assert.equal(surface.depth, 4);
    assert.deepEqual(surface.frame.translation, { x: 0, y: 0, z: 0 });
    const shapes: IAutoMoviePhysicalShape[] = deck.shapes();
    for (const side of ["left", "right"]) {
      const stanchion: IAutoMoviePhysicalShape = shape(shapes, `stanchion-${side}-0`);
      assert.ok(stanchion.kind === "box");
      const inner: number =
        Math.abs(stanchion.transform.position.x) - stanchion.halfExtents.x;
      assert.ok(near(inner, 0.64), side);
    }
  });

  test("sets the fewest stanchions that keep every bay within 1.5 m, evenly from end to end", (): void => {
    for (const [length, posts] of [
      [4, [-2, -2 / 3, 2 / 3, 2]],
      // Exactly two spacings: no third bay.
      [3, [-1.5, 0, 1.5]],
    ] satisfies [number, number[]][]) {
      const shapes: IAutoMoviePhysicalShape[] = requireArchetypeFixture(createDeckArchetype({
        length,
        beam: 1.4,
      })).shapes();
      const stations: number[] = shapes
        .filter((candidate: IAutoMoviePhysicalShape): boolean =>
          candidate.id.startsWith("stanchion-left-"),
        )
        .map((candidate: IAutoMoviePhysicalShape): number => candidate.transform.position.z);
      assert.equal(stations.length, posts.length, `${length} m`);
      posts.forEach((z: number, k: number): void => {
        const station: number | undefined = stations[k];
        assert.ok(station !== undefined, `${length} m post ${k} stands`);
        assert.ok(near(station, z), `${length} m post ${k}`);
      });
    }
  });

  test("tops the toprail at 1 m and fills below it with two lower rails, every opening within bound", (): void => {
    const deck = requireArchetypeFixture(createDeckArchetype({ length: 4, beam: 1.4 }));
    const rail: IAutoMovieAffordance = deck.affordance("leftRail");
    const aperture: number | undefined = rail.aperture;
    assert.ok(aperture !== undefined, "the toprail states its aperture");
    assert.ok(near(rail.frame.translation.y + aperture / 2, 1));
    const shapes: IAutoMoviePhysicalShape[] = deck.shapes();
    // 0.736 m from the lowest opening to the toprail's underside needs two
    // rails at 0.399 m each; one would leave a 0.717 m gap.
    assert.equal(
      shapes.filter((candidate: IAutoMoviePhysicalShape): boolean =>
        /^rail-left-\d+$/.test(candidate.id),
      ).length,
      2,
    );
    const lowest: IAutoMoviePhysicalShape = shape(shapes, "rail-left-1");
    const upper: IAutoMoviePhysicalShape = shape(shapes, "rail-left-2");
    assert.ok(lowest.kind === "capsule" && upper.kind === "capsule");
    assert.ok(near(lowest.transform.position.y - lowest.radius, 0.23));
    const between: number =
      upper.transform.position.y - upper.radius -
      (lowest.transform.position.y + lowest.radius);
    const below: number =
      1 - 0.034 - (upper.transform.position.y + upper.radius);
    assert.ok(between > 0 && between <= 0.38);
    assert.ok(below > 0 && below <= 0.38);
  });

  test("refuses a length that is not positive and a beam no wider than the two stanchions", (): void => {
    const result = createDeckArchetype({ length: 0, beam: 0.12 });
    for (const [axis, minimum] of [["length", 0], ["beam", 0.12]] as const)
      assertArchetypeRefused(result, {
        archetype: "deck",
        axis,
        feasible: { kind: "range", minimum, maximum: null, open: "minimum", unit: "m" },
      });
    const narrowest: number | undefined = requireArchetypeFixture(createDeckArchetype({
      length: 4,
      beam: 0.13,
    })).affordance("deck").width;
    assert.ok(narrowest !== undefined && narrowest > 0);
  });
});
