import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createBagArchetype } from "./createBagArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Kind = "suitcase" | "briefcase" | "toolbox" | "handbag" | "duffel";
type Bag = Extract<ReturnType<typeof createBagArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

const ATTACHE: string = "Samsonite and Rimowa attaches";
const STANLEY: string = "Stanley STST1-75520";
const NIOSH: string = "NIOSH 94-110 optimal handle";
const LONGCHAMP: string = "Longchamp Le Pliage M";
const TNF: string = "The North Face Base Camp Duffel M";
const INCH: number = AutoMovieArchetypeUnits.INCH;

function bag(kind: Kind, seed: number): Bag {
  return requireArchetypeFixture(createBagArchetype({ kind }, seed));
}

/** The body part's size along one axis. */
function body(kind: Kind, axis: "x" | "y" | "z"): (seed: number) => number {
  return (seed: number): number => archetypeExtent(bag(kind, seed), axis, ["body"]).size;
}

function mass(kind: Kind): (seed: number) => number {
  return (seed: number): number => bag(kind, seed).body.mass;
}

describe("createBagArchetype", (): void => {
  test("draws each bag inside its maker's published size and weight", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (
          [
            ["briefcase width", 0.415, 0.452, ATTACHE, body("briefcase", "x")],
            ["briefcase height", 0.35, 0.394, ATTACHE, body("briefcase", "y")],
            ["briefcase depth", 0.085, 0.147, ATTACHE, body("briefcase", "z")],
            ["briefcase mass", 2.3, 2.95, ATTACHE, mass("briefcase")],
            ["toolbox width", 0.482, 0.482, STANLEY, body("toolbox", "x")],
            ["toolbox height", 0.25, 0.25, STANLEY, body("toolbox", "y")],
            ["toolbox depth", 0.254, 0.254, STANLEY, body("toolbox", "z")],
            ["toolbox mass", 1.5, 1.5, STANLEY, mass("toolbox")],
            ["handbag width", 0.3, 0.3, LONGCHAMP, body("handbag", "x")],
            ["handbag height", 0.28, 0.28, LONGCHAMP, body("handbag", "y")],
            ["handbag depth", 0.2, 0.2, LONGCHAMP, body("handbag", "z")],
            [
              "handbag drop",
              0.11,
              0.12,
              LONGCHAMP,
              (s: number): number =>
                archetypeExtent(bag("handbag", s), "y", ["handle"]).high -
                archetypeExtent(bag("handbag", s), "y", ["body"]).high,
            ],
            ["handbag mass", 0.24, 0.24, LONGCHAMP, mass("handbag")],
            ["duffel width", 25 * INCH, 25 * INCH, TNF, body("duffel", "x")],
            ["duffel height", 14 * INCH, 14 * INCH, TNF, body("duffel", "y")],
            ["duffel depth", 14 * INCH, 14 * INCH, TNF, body("duffel", "z")],
            ["duffel mass", 1.62, 1.62, TNF, mass("duffel")],
          ] satisfies [string, number, number, string, (s: number) => number][]
        ).map(([name, minimum, maximum, source, measure]) => ({ name, minimum, maximum, source, measure })),
      ),
      [],
    );
  });

  test("draws every handle bar inside NIOSH's optimal grip diameter", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (["suitcase", "briefcase", "toolbox", "handbag", "duffel"] satisfies Kind[]).map((kind: Kind) => ({
          name: `${kind} handle bar`,
          minimum: 0.019,
          maximum: 0.038,
          source: NIOSH,
          measure: (s: number): number => archetypeExtent(bag(kind, s), "z", ["handle"]).size,
        })),
      ),
      [],
    );
  });

  test("raises a cased bag's 11.5 cm handle 5 cm over the body, framed at the bar", (): void => {
    for (const kind of ["suitcase", "briefcase", "toolbox", "duffel"] satisfies Kind[])
      for (const seed of [0, 1, 2]) {
        const made: Bag = bag(kind, seed);
        const handle = made.affordance("handle");
        const bar = archetypeExtent(made, "y", ["handle"]);
        assert(handle.length !== undefined, `${kind}@${seed}`);
        assert.ok(Math.abs(handle.length - 0.115) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs(bar.low - archetypeExtent(made, "y", ["body"]).high - 0.05) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs(handle.frame.translation.y - (bar.low + bar.high) / 2) <= 1e-9, `${kind}@${seed}`);
      }
  });

  test("tops a handbag's 11.5 cm handle at its drawn drop", (): void => {
    for (const seed of [0, 1, 2]) {
      const made: Bag = bag("handbag", seed);
      const length: number | undefined = made.affordance("handle").length;
      const handleDrop: number | undefined = made.dimensions.handleDrop;
      assert(length !== undefined && handleDrop !== undefined);
      assert.ok(Math.abs(length - 0.115) <= 1e-9);
      const drop: number =
        archetypeExtent(made, "y", ["handle"]).high - archetypeExtent(made, "y", ["body"]).high;
      assert.ok(Math.abs(drop - handleDrop) <= 1e-9);
    }
  });
});
