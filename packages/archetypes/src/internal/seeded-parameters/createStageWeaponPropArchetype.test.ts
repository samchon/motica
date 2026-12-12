import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, test } from "vitest";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeStageWeaponProp } from "../../props/AutoMovieArchetypeStageWeaponProp";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { requireArchetypeFixture } from "./requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

type Prop = Extract<ReturnType<typeof AutoMovieArchetypeStageWeaponProp.create>, IAutoMovieResult.ISuccess<unknown>>["value"];

/** Every padded silhouette at one authored display height. */
const HEIGHT: number = 1.25;
const prop = (kind: "mace" | "pike" | "shuo" | "halberd", seed?: number): Prop => requireArchetypeFixture(AutoMovieArchetypeStageWeaponProp.create({ kind, height: HEIGHT }, seed));

describe("createStageWeaponPropArchetype", (): void => {
  test("stands every model from the origin to its height, gripped on the shaft with the hand's approach", (): void => {
    for (const kind of ["mace", "pike", "shuo", "halberd"] as const) {
      const weapon: Prop = prop(kind);
      const vertical = archetypeExtent(weapon, "y");
      const shaft = archetypeExtent(weapon, "y", ["shaft"]);
      const grip = weapon.affordance("grip");
      assert.ok(nclose(vertical.low, 0) && nclose(vertical.high, HEIGHT), kind);
      assert.equal(grip.kind, "handle");
      assert.ok(grip.length != null && grip.frame.translation.y - grip.length / 2 > shaft.low && grip.frame.translation.y + grip.length / 2 < shaft.high, kind);
      assert.ok(nclose(AutoMovieArchetypeFrame.axis(grip.frame, "x").y, 1) && nclose(AutoMovieArchetypeFrame.axis(grip.frame, "y").z, -1), kind);
    }
  });

  test("tells the silhouettes apart at one height: a round mace, a pike narrower than the shuo, a one-sided halberd", (): void => {
    const width = (weapon: Prop): number => archetypeExtent(weapon, "x", ["ornament"]).size;
    const mace: Prop = prop("mace");
    assert.ok(nclose(width(mace), archetypeExtent(mace, "y", ["ornament"]).size));
    assert.ok(width(prop("pike")) < width(prop("shuo")) && width(prop("shuo")) < width(mace));
    const halberd = archetypeExtent(prop("halberd"), "x");
    assert.ok(halberd.high > 2 * -halberd.low);
  });

  test("reproduces the outline from the authored height under any seed and refuses a zero height", (): void => {
    const again: Prop = prop("pike", 17);
    assert.ok(nclose(archetypeExtent(again, "y").size, HEIGHT) && nclose(archetypeExtent(again, "x").size, archetypeExtent(prop("pike"), "x").size));
    assertArchetypeRefused(AutoMovieArchetypeStageWeaponProp.create({ kind: "pike", height: 0 }), { axis: "height" });
  });
});
