import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createDeviceArchetype } from "./createDeviceArchetype";
import type { AutoMovieArchetypeDevice } from "../../props/AutoMovieArchetypeDevice";
import { requireArchetypeFixture } from "./requireArchetypeFixture";

type Kind = "tablet" | "walkieTalkie";

const IPAD: string = "Apple iPad (10th generation)";
const RADIO: string = "Motorola MOTOTRBO CP200d";

function device(kind: Kind, seed: number): Extract<ReturnType<typeof createDeviceArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] {
  return requireArchetypeFixture(createDeviceArchetype({ kind }, seed));
}

describe("createDeviceArchetype", (): void => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation A saved camera recipe carries an out-of-range height and a tablet model.
   * @evidence contracts/development/testing.md#behavioral-verification Checks the failure value, both original input paths, and both observed values.
   * @evidence contracts/development/testing.md#independent-expectations The expected paths and input values are stated explicitly from the saved recipe.
   */
  test("returns independent catalogue and dimension findings in a saved camera recipe", (): void => {
    const saved = { kind: "camera", model: "wifi", height: -1 } as unknown as
      AutoMovieArchetypeDevice.IParams;
    const result = createDeviceArchetype(saved, 4);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.deepEqual(
      result.errors.map(({ path, value }) => [path, value]),
      [["$input.height", -1], ["$input.model", "wifi"]],
    );
  });

  test("draws a tablet and a radio inside their data sheets' size and weight", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (
          [
            ["tablet", IPAD, [0.2486, 0.2486], [0.1795, 0.1795], [0.007, 0.007], [0.477, 0.481]],
            ["walkieTalkie", RADIO, [0.1277, 0.1277], [0.0615, 0.0615], [0.039, 0.044], [0.341, 0.406]],
          ] satisfies [Kind, string, [number, number], [number, number], [number, number], [number, number]][]
        ).flatMap(([kind, source, height, width, thickness, mass]) =>
          (
            [
              ["height", height, (s: number) => archetypeExtent(device(kind, s), "y").size],
              ["width", width, (s: number) => archetypeExtent(device(kind, s), "x").size],
              ["thickness", thickness, (s: number) => archetypeExtent(device(kind, s), "z").size],
              ["mass", mass, (s: number) => device(kind, s).body.mass],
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

  test("holds the grip at mid-height across the slab and faces the front over the whole slab", (): void => {
    for (const [kind, face] of [
      ["tablet", "screen"],
      ["walkieTalkie", "speaker"],
    ] satisfies [Kind, "screen" | "speaker"][])
      for (const seed of [0, 1, 2]) {
        const slab = device(kind, seed);
        const grip = slab.affordance("grip");
        const front = slab.affordance(face);
        const height = archetypeExtent(slab, "y");
        const depth = archetypeExtent(slab, "z");
        assert.ok(Math.abs(grip.frame.translation.y - height.size / 2) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs(grip.aperture! - depth.size) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs(front.frame.translation.z - depth.high) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs(front.width! - archetypeExtent(slab, "x").size) <= 1e-9, `${kind}@${seed}`);
        assert.ok(Math.abs(front.depth! - height.size) <= 1e-9, `${kind}@${seed}`);
      }
  });
});
