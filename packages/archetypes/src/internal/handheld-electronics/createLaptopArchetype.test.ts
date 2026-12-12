import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import type { IAutoMovieAffordance } from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeKeyboard } from "../../props/AutoMovieArchetypeKeyboard";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { createLaptopArchetype } from "./createLaptopArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** Roundoff of the lid's rigid rotation over sub-metre distances. */
const POSITION: number = 1e-9;

describe("createLaptopArchetype", (): void => {
  test("lays each model's screen on the lid, reading from hinge to top", (): void => {
    for (const model of ["air13", "air15"] satisfies ("air13" | "air15")[])
      for (const seed of [1, 2, 3]) assertArchetypeSurface(requireArchetypeFixture(createLaptopArchetype({ model }, seed)), "screen", "upright");
  });

  test("closes the lid by its 110 degree hinge travel, carrying the screen to the deck and the grasp to the front edge", (): void => {
    const open = requireArchetypeFixture(createLaptopArchetype({ model: "air13" }));
    const hinge: IAutoMovieAffordance = open.affordance("hinge");
    assert.equal(hinge.travel, 110);
    assert.deepEqual(hinge.parts, ["lid"]);
    const closed = requireArchetypeFixture(open.articulate({ hinge: hinge.travel! }));
    // The air13 model fixes every laptop dimension.
    const height: number = open.dimensions.height!;
    assert.ok(vclose(closed.affordance("screen").frame.translation, { x: 0, y: height, z: 0 }, POSITION), "screen on the deck");
    assert.ok(Math.abs(closed.affordance("lid").frame.translation.z - open.dimensions.depth! / 2) <= POSITION, "grasp at the front edge");
    assert.deepEqual(closed.affordance("homeRow").frame, open.affordance("homeRow").frame);
    assert.ok(open.affordance("screen").frame.translation.y > height, "open at zero travel");
    assertArchetypeRefused(open.articulate({ hinge: 111 }), {});
  });

  test("keeps a saved laptop keyboard's fixed contacts at the named model's open screen", (): void => {
    const saved = requireArchetypeFixture(AutoMovieArchetypeKeyboard.create({ kind: "laptop", model: "air13" }));
    assert.deepEqual(
      saved.affordances.map(({ id, rides }) => [id, rides]),
      [
        ["keys", undefined],
        ["homeRow", undefined],
        ["screen", undefined],
        ["lid", undefined],
      ],
    );
    assert.deepEqual(saved.affordance("screen").frame, requireArchetypeFixture(createLaptopArchetype({ model: "air13" })).affordance("screen").frame);
  });
});
