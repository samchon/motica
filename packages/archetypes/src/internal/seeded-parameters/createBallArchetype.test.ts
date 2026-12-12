import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeBall } from "../../sport/AutoMovieArchetypeBall";
import { createBallArchetype } from "./createBallArchetype";
import { requireArchetypeFixture } from "./requireArchetypeFixture";

/** A millimetre, the tolerance for a placed contact. */
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;

function ball(kind: AutoMovieArchetypeBall.Kind, seed: number): Extract<ReturnType<typeof createBallArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] {
  return requireArchetypeFixture(createBallArchetype({ kind }, seed));
}

describe("createBallArchetype", (): void => {
  test("draws each ball inside its rule's size; a girth bounds a diameter as girth over pi", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (
          [
            ["cricket", "x", 0.224 / Math.PI, 0.229 / Math.PI, "MCC Law 4"],
            ["bowling", "y", 8.5 * INCH, 8.595 * INCH, "USBC"],
            ["rugby", "x", 0.28, 0.3, "World Rugby Law 2"],
            ["rugby", "z", 0.58 / Math.PI, 0.62 / Math.PI, "World Rugby Law 2"],
            ["americanFootball", "x", 11 * INCH, 11.25 * INCH, "NFL Rule 2"],
            ["americanFootball", "y", (21 * INCH) / Math.PI, (21.25 * INCH) / Math.PI, "NFL Rule 2"],
          ] satisfies [AutoMovieArchetypeBall.Kind, "x" | "y" | "z", number, number, string][]
        ).map(([kind, axis, minimum, maximum, source]) => ({
          name: `${kind} along ${axis}`,
          minimum,
          maximum,
          source,
          measure: (s: number): number => archetypeExtent(ball(kind, s), axis).size,
        })),
      ),
      [],
    );
  });

  test("builds a puck 7.6 cm across and 2.5 cm thick", (): void => {
    const puck = ball("puck", 3);
    assert.ok(Math.abs(archetypeExtent(puck, "x").size - 0.076) <= MM);
    assert.ok(Math.abs(archetypeExtent(puck, "y").size - 0.025) <= MM);
  });

  test("rests on the ground with its grip across the middle and its top on the crown", (): void => {
    for (const kind of ["cricket", "bowling", "rugby", "americanFootball", "puck"] satisfies AutoMovieArchetypeBall.Kind[])
      for (const seed of [0, 12]) {
        const made = ball(kind, seed);
        const y = archetypeExtent(made, "y");
        const grip = made.affordance("grip");
        assert.ok(Math.abs(y.low) <= MM, `${kind}@${seed}`);
        assert.ok(Math.abs(grip.frame.translation.y - (y.low + y.high) / 2) <= MM, `${kind}@${seed}`);
        assert.ok(Math.abs(grip.aperture! - y.size) <= MM, `${kind}@${seed}`);
        assert.ok(Math.abs(made.affordance("top").frame.translation.y - y.high) <= MM, `${kind}@${seed}`);
      }
  });
});
