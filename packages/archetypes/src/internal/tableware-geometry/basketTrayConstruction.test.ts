import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { basketTrayConstruction } from "./basketTrayConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The handle bar's 120 mm hand clearance over the rim, and its 25 mm bar. */
const CLEARANCE: number = 0.12;
const BAR: number = 0.025;

describe("basketTrayConstruction", (): void => {
  test("raises the handle bar 120 mm over the rim, front wall to back wall", (): void => {
    for (const model of ["risatorp25", "risatorp42"] satisfies ("risatorp25" | "risatorp42")[]) {
      const basket = requireArchetypeFixture(basketTrayConstruction({ model }, 2));
      const rim: number = archetypeExtent(basket, "y", ["wallFront"]).high;
      const front = archetypeExtent(basket, "z", ["wallFront"]);
      const back = archetypeExtent(basket, "z", ["wallBack"]);
      const handle = basket.affordance("handle");
      near(handle.frame.translation, { x: 0, y: rim + CLEARANCE, z: 0 });
      near(AutoMovieEngineQuaternion.rotateVector(handle.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 0, y: 0, z: 1 });
      assert.equal(handle.aperture, BAR);
      const frontPost = archetypeExtent(basket, "z", ["frontPost"]);
      const backPost = archetypeExtent(basket, "z", ["backPost"]);
      assert.ok(Math.abs((frontPost.low + frontPost.high) / 2 - (front.low + front.high) / 2) <= 1e-12, "the front post rises from the front wall");
      assert.ok(Math.abs((backPost.low + backPost.high) / 2 - (back.low + back.high) / 2) <= 1e-12, "the back post rises from the back wall");
      assert.ok(Math.abs((handle.length ?? 0) - (frontPost.low - backPost.high)) <= 1e-12, "the hand closes on the clear bar between the posts");
      for (const post of ["frontPost", "backPost"]) {
        const y = archetypeExtent(basket, "y", [post]);
        assert.ok(y.low <= rim + 1e-12 && y.high >= rim + CLEARANCE - 1e-12, `${post} spans rim to bar`);
      }
    }
  });
});

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(vclose(actual, expected, 1e-12), `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`);
}
