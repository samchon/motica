import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { fullFaceHandheldDevice } from "./fullFaceHandheldDevice";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("fullFaceHandheldDevice", (): void => {
  test("puts the face over the whole front and the power grip across the whole back", (): void => {
    for (const model of ["nimh1400", "liIon2900"] satisfies ("nimh1400" | "liIon2900")[]) {
      const radio = requireArchetypeFixture(fullFaceHandheldDevice("walkieTalkie", "walkie-talkie", { model }, 5, "speaker"));
      const x = archetypeExtent(radio, "x");
      const y = archetypeExtent(radio, "y");
      const z = archetypeExtent(radio, "z");
      assert.ok(Math.abs(y.low) <= 1e-12, "the case stands on Y zero");

      const face = radio.affordance("speaker");
      near(face.frame.translation, { x: 0, y: y.size / 2, z: z.high });
      near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
      assert.ok(Math.abs((face.width ?? 0) - x.size) <= 1e-12);
      assert.ok(Math.abs((face.depth ?? 0) - y.size) <= 1e-12);

      const grip = radio.affordance("grip");
      near(grip.frame.translation, { x: 0, y: y.size / 2, z: 0 });
      near(AutoMovieEngineQuaternion.rotateVector(grip.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: -1 });
      assert.ok(Math.abs((grip.aperture ?? 0) - z.size) <= 1e-12);
      assert.ok(Math.abs((grip.length ?? 0) - y.size) <= 1e-12);
    }
  });

  test("names the face by the caller's choice", (): void => {
    const tablet = requireArchetypeFixture(fullFaceHandheldDevice("tablet", "tablet", { model: "wifi" }, 1, "screen"));
    assert.deepEqual(
      tablet.affordances.map((affordance): string => affordance.id).sort(),
      ["grip", "screen"],
    );
  });
});

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(vclose(actual, expected, 1e-12), `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`);
}
