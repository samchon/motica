import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { servingTrayTrayConstruction } from "./servingTrayTrayConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("servingTrayTrayConstruction", (): void => {
  test("hooks both hands over the short end walls at their mid-height, facing out", (): void => {
    for (const model of ["smorling", "grilltider", "smula"] satisfies ("smorling" | "grilltider" | "smula")[]) {
      const tray = requireArchetypeFixture(servingTrayTrayConstruction({ model }, 0));
      for (const [id, wall, sign] of [
        ["leftHandle", "wallLeft", 1],
        ["rightHandle", "wallRight", -1],
      ] satisfies ["leftHandle" | "rightHandle", string, number][]) {
        const x = archetypeExtent(tray, "x", [wall]);
        const y = archetypeExtent(tray, "y", [wall]);
        const handle = tray.affordance(id);
        near(handle.frame.translation, { x: (x.low + x.high) / 2, y: (y.low + y.high) / 2, z: 0 });
        near(AutoMovieEngineQuaternion.rotateVector(handle.frame.rotation, { x: 0, y: 1, z: 0 }), { x: sign, y: 0, z: 0 });
        assert.ok(Math.abs((handle.aperture ?? 0) - x.size) <= 1e-12, "the hook closes over the wall's thickness");
      }
    }
  });

  test("carries the tray on a flat hand under the floor's centre and stands a glass on the floor's top there", (): void => {
    const tray = requireArchetypeFixture(servingTrayTrayConstruction({ model: "smula" }, 6));
    const floor = archetypeExtent(tray, "y", ["floor"]);
    const palm = tray.affordance("palm");
    near(palm.frame.translation, { x: 0, y: floor.low, z: 0 });
    near(AutoMovieEngineQuaternion.rotateVector(palm.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: -1, z: 0 });
    near(tray.affordance("rest").frame.translation, { x: 0, y: floor.high, z: 0 });
  });
});

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(vclose(actual, expected, 1e-12), `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`);
}
