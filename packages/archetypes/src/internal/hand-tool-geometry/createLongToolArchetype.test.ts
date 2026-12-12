import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import { describe, test } from "vitest";

import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { AutoMovieArchetypeLongTool } from "../../props/AutoMovieArchetypeLongTool";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type LongTool = Extract<ReturnType<typeof AutoMovieArchetypeLongTool.create>, IAutoMovieResult.ISuccess<unknown>>["value"];

const rod = (seed: number): LongTool => requireArchetypeFixture(AutoMovieArchetypeLongTool.create({ kind: "fishingRod" }, seed));
const axe = (seed: number): LongTool => requireArchetypeFixture(AutoMovieArchetypeLongTool.create({ kind: "forestAxe" }, seed));

describe("createLongToolArchetype", (): void => {
  test("keeps a fishing rod and a forest axe inside their cited bands over 200 seeds", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        // Daiwa's seven Ninja X models.
        { name: "rod length", minimum: 1.83, maximum: 2.74, source: "Daiwa Ninja X", measure: (seed) => archetypeExtent(rod(seed), "y").size },
        { name: "rod mass", minimum: 0.106, maximum: 0.178, source: "Daiwa Ninja X", measure: (seed) => rod(seed).body.mass },
        {
          name: "axe length",
          minimum: 25 * AutoMovieArchetypeUnits.INCH,
          maximum: 0.65,
          source: "Gränsfors Bruk 430 and its retailer",
          measure: (seed) => archetypeExtent(axe(seed), "y").size,
        },
        { name: "axe head length", minimum: 0.163, maximum: 0.163, source: "a retailer's measurement of the 430", measure: (seed) => archetypeExtent(axe(seed), "z").size },
        {
          name: "axe edge",
          minimum: 3.5 * AutoMovieArchetypeUnits.INCH,
          maximum: 0.09,
          source: "the Axe Book and a retailer",
          measure: (seed) => axe(seed).affordance("face").width!,
        },
        {
          name: "axe head mass",
          minimum: 0.9,
          maximum: 2 * AutoMovieArchetypeUnits.POUND,
          source: "the Axe Book and a retailer",
          // From the balance: the head's centre is half the edge up, the handle's halfway between the edge and the top.
          measure: (seed) => {
            const tool: LongTool = axe(seed);
            const edge: number = tool.affordance("face").width!;
            const handle: number = (edge + archetypeExtent(tool, "y").size) / 2;
            return (tool.body.mass * (handle - tool.body.centerOfMass!.y)) / (handle - edge / 2);
          },
        },
        { name: "axe mass", minimum: 1.2, maximum: 1.2, source: "Gränsfors Bruk 430", measure: (seed) => axe(seed).body.mass },
      ]),
      [],
    );
  });

  test("grips the rod at its butt, half the grip up, and casts from its top", (): void => {
    for (const seed of [0, 1, 2]) {
      const tool: LongTool = rod(seed);
      const grip = tool.affordance("grip");
      assert.ok(Math.abs(grip.frame.translation.y - grip.length! / 2) <= 1e-12, `${seed}`);
      assert.ok(Math.abs(tool.affordance("tip").frame.translation.y - archetypeExtent(tool, "y").high) <= 1e-12, `${seed}`);
    }
  });

  test("sizes the axe handle by its hickory's mass and puts the edge a head's length ahead, facing +Z", (): void => {
    for (const seed of [0, 1, 2]) {
      const tool: LongTool = axe(seed);
      const face = tool.affordance("face");
      const length: number = archetypeExtent(tool, "y").size;
      // Hickory of 800 kg/m^3 over the handle below the head weighs the whole less the head.
      const diameter: number = Math.sqrt((4 * (tool.body.mass - tool.dimensions.headMass!)) / (Math.PI * 800 * (length - face.width!)));
      assert.ok(Math.abs(tool.affordance("shaft").aperture! - diameter) <= 1e-9, `${seed}`);
      // The poll is flush with the handle's back.
      assert.ok(Math.abs(archetypeExtent(tool, "z").low + diameter / 2) <= 1e-9, `${seed}`);
      assert.ok(Math.abs(face.frame.translation.z - (tool.dimensions.headLength! - diameter / 2)) <= 1e-9, `${seed}`);
      assert.ok(Math.abs(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }).z - 1) <= 1e-9, `${seed}`);
    }
  });
});
