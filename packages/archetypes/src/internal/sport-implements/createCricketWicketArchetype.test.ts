import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createCricketWicketArchetype } from "./createCricketWicketArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
/** MCC Law 8: the wicket 9 in wide, the stumps 28 in tall and 1.38 to 1.5 in thick; the bails 4.31 in long, projecting at most 0.5 in above the stumps. */
const WIDTH: number = 9 * INCH;
const HEIGHT: number = 28 * INCH;
const BAIL: number = 4.31 * INCH;
const PROJECTION: number = 0.5 * INCH;

const STUMPS = ["leftStump", "middleStump", "rightStump"] satisfies ("leftStump" | "middleStump" | "rightStump")[];
const BAILS = ["leftBail", "rightBail"] satisfies ("leftBail" | "rightBail")[];

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

describe("createCricketWicketArchetype", (): void => {
  test("pitches the stumps 28 in tall, the outer edges 9 in apart, evenly spaced", (): void => {
    for (const seed of [0, 4, 17]) {
      const wicket = requireArchetypeFixture(createCricketWicketArchetype({}, seed));
      near(archetypeExtent(wicket, "x", [...STUMPS]).size, WIDTH, 1e-12, "width");
      for (const stump of STUMPS) {
        near(archetypeExtent(wicket, "y", [stump]).low, 0, 1e-12, `${stump} foot`);
        near(archetypeExtent(wicket, "y", [stump]).high, HEIGHT, 1e-12, `${stump} top`);
      }
      const left = archetypeExtent(wicket, "x", ["leftStump"]);
      const middle = archetypeExtent(wicket, "x", ["middleStump"]);
      const right = archetypeExtent(wicket, "x", ["rightStump"]);
      near(middle.low - left.high, right.low - middle.high, 1e-12, "even gaps");
    }
  });

  test("draws the stumps' diameter across the Law's band", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "stump diameter",
          minimum: 0.035,
          maximum: 1.5 * INCH,
          source: "MCC Law 8.2",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createCricketWicketArchetype({}, s)), "z", ["middleStump"]).size,
        },
      ]),
      [],
    );
  });

  test("lays each bail the Law's length across two stumps, projecting no more than 0.5 in", (): void => {
    const wicket = requireArchetypeFixture(createCricketWicketArchetype({}, 2));
    for (const bail of BAILS) {
      const parts: string[] = [bail, `${bail}Spigot`];
      near(archetypeExtent(wicket, "x", parts).size, BAIL, 0.0005, `${bail} length`);
      const top: number = archetypeExtent(wicket, "y", parts).high;
      assert(top > HEIGHT && top - HEIGHT <= PROJECTION, `${bail} projects ${top - HEIGHT}`);
    }
    const left = archetypeExtent(wicket, "x", ["leftBail", "leftBailSpigot"]);
    assert(left.low < archetypeExtent(wicket, "x", ["leftStump"]).high && left.high > archetypeExtent(wicket, "x", ["middleStump"]).low);
  });

  test("names each stump and bail as a socket at its own place", (): void => {
    const wicket = requireArchetypeFixture(createCricketWicketArchetype({}, 2));
    for (const stump of STUMPS) {
      const x = archetypeExtent(wicket, "x", [stump]);
      const site = wicket.affordance(stump).frame.translation;
      near(site.x, (x.low + x.high) / 2, 1e-12, `${stump} x`);
      near(site.y, HEIGHT / 2, 1e-12, `${stump} y`);
      assert.equal(site.z, 0);
    }
    for (const bail of BAILS) {
      const site = wicket.affordance(bail).frame.translation;
      const x = archetypeExtent(wicket, "x", [bail]);
      near(site.x, (x.low + x.high) / 2, 1e-12, bail);
    }
  });
});
