import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEnginePhysics } from "@automovie/engine";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createThrowingCircleArchetype } from "./createThrowingCircleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** World Athletics: the circles' inside diameters and the javelin runway's width and arc radius, metres. */
const CIRCLE = { shot: [2.13, 2.14], hammer: [2.13, 2.14], discus: [2.495, 2.505] } satisfies Record<string, [number, number]>;
const RUNWAY = { width: 4, radius: 8 };

/** The marking's span through its centre along the horizontal direction at `angle`, measured on its colliders. */
function span(place: Extract<ReturnType<typeof createThrowingCircleArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], angle: number): number {
  const direction = { x: Math.cos(angle), y: 0, z: Math.sin(angle) };
  const origin = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  let low: number = Infinity;
  let high: number = -Infinity;
  for (const shape of place.shapes()) {
    const [from, to] = AutoMovieEnginePhysics.preparePhysicalShapeSpan(shape)(origin, direction);
    low = Math.min(low, from);
    high = Math.max(high, to);
  }
  return high - low;
}

describe("createThrowingCircleArchetype", (): void => {
  test("draws each circle's diameter across the rule's band", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (["shot", "hammer", "discus"] satisfies ("shot" | "hammer" | "discus")[]).map((event) => ({
          name: `${event} circle diameter`,
          minimum: CIRCLE[event][0],
          maximum: CIRCLE[event][1],
          source: "World Athletics throwing circles",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createThrowingCircleArchetype({ event }, s)), "x").size,
        })),
      ),
      [],
    );
  });

  test("marks a round circle: the same diameter across every direction", (): void => {
    for (const event of ["shot", "discus"] satisfies ("shot" | "discus")[]) {
      const place = requireArchetypeFixture(createThrowingCircleArchetype({ event }, 2));
      const across: number = archetypeExtent(place, "x").size;
      for (let k: number = 0; k < 16; ++k) {
        const measured: number = span(place, (Math.PI * k) / 16);
        // Under 3 mm on the discus's 2.5 m, inside the rule's ±5 mm.
        assert(Math.abs(measured - across) <= 0.003, `${event} ${k}: ${measured}`);
      }
    }
  });

  test("lays the marking flat on the floor, centred on the origin, the surface over it", (): void => {
    const place = requireArchetypeFixture(createThrowingCircleArchetype({ event: "hammer" }, 2));
    const y = archetypeExtent(place, "y");
    assert.equal(y.low, 0);
    assert(y.size > 0 && y.size <= 0.01);
    const x = archetypeExtent(place, "x");
    assert(Math.abs(x.low + x.high) <= 1e-12);
    const circle = place.affordance("circle");
    assert.deepEqual(circle.frame.translation, { x: 0, y: 0, z: 0 });
    assert(circle.width !== undefined && Math.abs(circle.width - x.size) <= 1e-12);
  });

  test("ends the javelin runway at the arc, the runway at the rule's width behind it", (): void => {
    const place = requireArchetypeFixture(createThrowingCircleArchetype({ event: "javelin" }, 2));
    assert.equal(archetypeExtent(place, "x").size, RUNWAY.width);
    assert(Math.abs(archetypeExtent(place, "z").high) <= 1e-12);
    const arc = place.affordance("arc");
    assert.equal(arc.width, RUNWAY.width);
    assert.equal(arc.depth, RUNWAY.radius);
    assert.equal(place.name, "javelin throwing runway");
  });
});
