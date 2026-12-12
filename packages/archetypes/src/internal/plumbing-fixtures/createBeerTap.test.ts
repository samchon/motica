import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createBeerTap } from "./createBeerTap";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = AutoMovieArchetypeUnits.INCH;
const MM: number = AutoMovieArchetypeUnits.MILLIMETRE;

/** A millimetre, the tolerance for a placed contact. */
function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-3, `${label}: ${actual}, ${expected} expected`);
}

describe("createBeerTap", (): void => {
  test("raises Perlick's tower: 12 15/16 in tall on a 6 in base and a 4 5/8 in column", (): void => {
    const tower = requireArchetypeFixture(createBeerTap({}, 2));
    near(archetypeExtent(tower, "y").high, (12 + 15 / 16) * INCH, "height");
    near(archetypeExtent(tower, "x", ["base"]).size, 6 * INCH, "base");
    near(archetypeExtent(tower, "z", ["column"]).size, (4 + 5 / 8) * INCH, "column");
    near(archetypeExtent(tower, "z", ["head"]).size, (6 + 7 / 16) * INCH, "head depth");
  });

  test("hangs Micro Matic's faucets 5 1/2 in apart under the head's front", (): void => {
    const tower = requireArchetypeFixture(createBeerTap({}, 2));
    // The head's middle height and its front face, from the published tower.
    const middle: number = (12 + 15 / 16 - (6 + 7 / 16) / 2) * INCH;
    const face: number = ((6 + 7 / 16) / 2) * INCH;
    const left: IAutoMovieVector3 = tower.affordance("leftSpout").frame.translation;
    const right: IAutoMovieVector3 = tower.affordance("rightSpout").frame.translation;
    near(left.x - right.x, 5.5 * INCH, "faucet spacing");
    for (const [side, spout, tap] of [
      ["left", left, tower.affordance("leftTap").frame.translation],
      ["right", right, tower.affordance("rightTap").frame.translation],
    ] satisfies [string, IAutoMovieVector3, IAutoMovieVector3][]) {
      near(middle - spout.y, 42.15 * MM, `${side} spout drop`);
      near(spout.z - face, 44.03 * MM, `${side} spout reach`);
      near(tap.y - spout.y, 97.64 * MM, `${side} lever stud top`);
    }
  });
});
