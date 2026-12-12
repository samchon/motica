import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createChopsticksArchetype } from "./createChopsticksArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** Each stick's 0.24 m length and 6 mm diameter, and the 12 degree travel. */
const LENGTH: number = 0.24;
const DIAMETER: number = 0.006;
const SPREAD: number = 12;

describe("createChopsticksArchetype", (): void => {
  test("lays the lower stick along +Z and holds it a third along its length", (): void => {
    const pair = createChopsticksArchetype();
    assert.ok(Math.abs(archetypeExtent(pair, "z", ["lower"]).size - LENGTH) <= 1e-12);
    assert.ok(Math.abs(archetypeExtent(pair, "y", ["lower"]).size - DIAMETER) <= 1e-12);
    assert.ok(Math.abs(pair.affordance("grip").frame.translation.z - LENGTH / 3) <= 1e-12);
  });

  test("closes the upper stick's tip onto the lower's beside it at the tips socket after the whole travel", (): void => {
    const pair = createChopsticksArchetype();
    const tips: IAutoMovieVector3 = pair.affordance("tips").frame.translation;
    const open: IAutoMovieVector3 = axisAt(pair, tips.z);
    assert.ok(open.y > DIAMETER, "rests open over the tips");
    const closed: IAutoMovieVector3 = axisAt(requireArchetypeFixture(pair.articulate({ pinch: SPREAD })), tips.z);
    assert.ok(Math.abs(closed.y - tips.y) <= 1e-9, "level with the lower stick's axis");
    assert.ok(Math.abs(closed.x - DIAMETER) <= 1e-9, "one diameter across, touching it");
  });
});

/** The upper stick's axis point at a Z, from its posed collider. */
function axisAt(pair: AutoMovieArchetype<"pinch" | "grip" | "tips", string>, z: number): IAutoMovieVector3 {
  const upper = pair.shapes().find((shape): boolean => shape.id === "upper");
  assert.ok(upper !== undefined);
  const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(upper.transform.rotation, { x: 0, y: 1, z: 0 });
  return AutoMovieEngineVector3.addScaled(upper.transform.position, along, (z - upper.transform.position.z) / along.z);
}
