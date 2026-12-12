import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { AutoMovieArchetypeMobilityAid } from "../../props/AutoMovieArchetypeMobilityAid";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Aid = Extract<ReturnType<typeof AutoMovieArchetypeMobilityAid.create>, IAutoMovieResult.ISuccess<unknown>>["value"];

/** Drive Medical's offset cane and its 10210-1 walker. */
const DRIVE: string = "Drive Medical offset cane and walker 10210-1";

/** Provita's infusion stand. */
const PROVITA: string = "Provita I-PRE003 / I-PRE013";

const { INCH, POUND } = AutoMovieArchetypeUnits;

describe("createMobilityAidArchetype", (): void => {
  test("keeps a cane, both walkers and an infusion stand inside their cited bands over 200 seeds", (): void => {
    const cane = (seed: number): Aid => requireArchetypeFixture(AutoMovieArchetypeMobilityAid.create({ kind: "cane" }, seed));
    const walker = (seed: number, model?: "adult" | "junior"): Aid => requireArchetypeFixture(AutoMovieArchetypeMobilityAid.create({ kind: "walker", ...(model === undefined ? {} : { model }) }, seed));
    const stand = (seed: number): Aid => requireArchetypeFixture(AutoMovieArchetypeMobilityAid.create({ kind: "infusionStand" }, seed));
    assert.deepEqual(
      archetypeBandSweep([
        { name: "cane handle height", minimum: 30 * INCH, maximum: 39 * INCH, source: DRIVE, measure: (seed) => archetypeExtent(cane(seed), "y").high },
        { name: "cane shaft", minimum: 0.75 * INCH, maximum: 0.75 * INCH, source: DRIVE, measure: (seed) => archetypeExtent(cane(seed), "x", ["shaft"]).size },
        { name: "adult walker height", minimum: 32 * INCH, maximum: 39 * INCH, source: DRIVE, measure: (seed) => archetypeExtent(walker(seed, "adult"), "y").high },
        { name: "junior walker height", minimum: 25 * INCH, maximum: 32.25 * INCH, source: DRIVE, measure: (seed) => archetypeExtent(walker(seed, "junior"), "y").high },
        { name: "walker width", minimum: 24 * INCH, maximum: 24 * INCH, source: DRIVE, measure: (seed) => archetypeExtent(walker(seed), "x").size },
        { name: "walker mass", minimum: 7 * POUND, maximum: 7.5 * POUND, source: DRIVE, measure: (seed) => walker(seed).body.mass },
        { name: "stand height", minimum: 1.43, maximum: 2.26, source: PROVITA, measure: (seed) => archetypeExtent(stand(seed), "y").high },
        // The base's diameter is twice a castor's outer reach from the tube's axis; the first leg points along +Z.
        { name: "stand base", minimum: 0.63, maximum: 0.63, source: PROVITA, measure: (seed) => 2 * archetypeExtent(stand(seed), "z", ["castor0"]).high },
        { name: "stand tube", minimum: 0.0337, maximum: 0.0337, source: PROVITA, measure: (seed) => stand(seed).affordance("grip").aperture! },
        { name: "stand mass", minimum: 12, maximum: 12, source: PROVITA, measure: (seed) => stand(seed).body.mass },
      ]),
      [],
    );
  });

  test("sets the walker's grips on its side rails, the frame's width less one tube apart", (): void => {
    for (const seed of [0, 1, 2]) {
      const walker: Aid = requireArchetypeFixture(AutoMovieArchetypeMobilityAid.create({ kind: "walker" }, seed));
      const left = walker.affordance("leftGrip");
      const apart: number = left.frame.translation.x - walker.affordance("rightGrip").frame.translation.x;
      assert.ok(Math.abs(apart - (archetypeExtent(walker, "x").size - left.aperture!)) <= 1e-9, `${seed}: ${apart}`);
    }
  });

  test("stands the infusion stand on the floor, hook at its top and its mass below the outer tube's middle", (): void => {
    // An 8.9 kg base under 3.1 kg of tubes keeps the balance low.
    for (const seed of [0, 1, 2]) {
      const stand: Aid = requireArchetypeFixture(AutoMovieArchetypeMobilityAid.create({ kind: "infusionStand" }, seed));
      const whole = archetypeExtent(stand, "y");
      const outer = archetypeExtent(stand, "y", ["outerTube"]);
      assert.ok(Math.abs(whole.low) <= 1e-9, `${seed}`);
      assert.ok(Math.abs(stand.affordance("hook").frame.translation.y - whole.high) <= 1e-9, `${seed}`);
      assert.ok(stand.body.centerOfMass !== null && stand.body.centerOfMass.y <= (outer.low + outer.high) / 2, `${seed}`);
    }
  });
});
