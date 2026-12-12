import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { FINGER_RING_PIECES } from "./FINGER_RING_PIECES";
import { createFingerRingArchetype } from "./createFingerRingArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createFingerRingArchetype", (): void => {
  test("bends the wire round the drawn finger in the XY plane, the finger along Z", (): void => {
    const model: Extract<ReturnType<typeof createFingerRingArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createFingerRingArchetype(
      {},
      13,
    ));
    const { circumference, wire, mass }: typeof model.dimensions = model.dimensions;
    assert.ok(
      circumference !== undefined && wire !== undefined && mass !== undefined,
      "every drawn dimension",
    );
    assert.ok(nclose(model.properties.mass, mass));
    assert.equal(model.parts.length, FINGER_RING_PIECES);
    const centreline: number = circumference / (2 * Math.PI) + wire / 2;
    assert.ok(nclose(archetypeExtent(model, "z").size, wire), "one wire thick");
    // Twelve equal chords close the band symmetrically round the finger.
    for (const axis of ["x", "y"] satisfies ("x" | "y")[]) {
      const extent: ReturnType<typeof archetypeExtent> = archetypeExtent(model, axis);
      assert.ok(nclose(extent.low, -extent.high), axis);
      assert.ok(extent.high > centreline && extent.high <= centreline + wire / 2 + 1e-12, axis);
    }

    const wear: IAutoMovieAffordance = model.affordance("wear");
    assert.ok(vclose(wear.frame.translation, { x: 0, y: 0, z: 0 }));
    assert.ok(
      vclose(AutoMovieEngineQuaternion.rotateVector(wear.frame.rotation, UP), {
        x: 0,
        y: 0,
        z: 1,
      }),
    );
    const hold: IAutoMovieAffordance = model.affordance("hold");
    assert.equal(hold.kind, "handle");
    assert.ok(vclose(hold.frame.translation, { x: 0, y: centreline, z: 0 }));
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      hold.frame.rotation,
      UP,
    );
    assert.ok(vclose(up, UP), "the pinch reaches the band from above");
  });
});
