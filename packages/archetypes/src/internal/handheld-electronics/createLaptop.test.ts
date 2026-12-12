import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createLaptop } from "./createLaptop";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The lid's opening from the deck, degrees. */
const OPEN: number = 110;

describe("createLaptop", (): void => {
  test("leans the screen back from the deck's rear edge at 110 degrees, centred half a deck depth up the lid", (): void => {
    for (const model of ["air13", "air15"] satisfies ("air13" | "air15")[]) {
      const laptop = requireArchetypeFixture(createLaptop({ model }, 3));
      const deck = { y: archetypeExtent(laptop, "y", ["base"]), z: archetypeExtent(laptop, "z", ["base"]) };
      const pivot: IAutoMovieVector3 = { x: 0, y: deck.y.high, z: deck.z.low };
      const screen = laptop.affordance("screen");
      const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(screen.frame.rotation, { x: 0, y: 1, z: 0 });
      const rad: number = (OPEN * Math.PI) / 180;
      assert.ok(Math.abs(normal.y - Math.sin(rad - Math.PI / 2)) <= 1e-12, "the normal leans 20 degrees up from horizontal");
      assert.ok(normal.z > 0, "the screen faces the user at +Z");
      const up: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(screen.frame.translation, pivot);
      assert.ok(Math.abs(AutoMovieEngineVector3.dot(up, normal)) <= 1e-12, "the screen's centre lies on the lid's face plane through the hinge");
      assert.ok(Math.abs(AutoMovieEngineVector3.length(up) - deck.z.size / 2) <= 1e-12);
      assert.ok(Math.abs((screen.depth ?? 0) - deck.z.size) <= 1e-12, "the lid is as tall as the deck is deep");
      assert.equal(screen.rides, undefined);
    }
  });

  test("hands the articulation the hinge line and lid angle, and rides the screen and lid on its carrier", (): void => {
    const seen: { pivot: IAutoMovieVector3; tilt: number }[] = [];
    const laptop = requireArchetypeFixture(createLaptop<"hinge">({ model: "air13" }, 1, (builder, pivot, tilt): string => {
      seen.push({ pivot, tilt });
      builder.affordance({
        id: "hinge",
        kind: "hinge",
        frame: AutoMovieArchetypeFrame.facing(pivot, { x: 1, y: 0, z: 0 }),
        extent: null,
        travel: tilt,
        parts: ["lid"],
      });
      return "hinge";
    }));
    const deck = { y: archetypeExtent(laptop, "y", ["base"]), z: archetypeExtent(laptop, "z", ["base"]) };
    assert.equal(seen.length, 1);
    const [call] = seen;
    assert.ok(call !== undefined);
    assert.equal(call.tilt, OPEN);
    assert.ok(AutoMovieEngineVector3.distance(call.pivot, { x: 0, y: deck.y.high, z: deck.z.low }) <= 1e-12);
    assert.equal(laptop.affordance("screen").rides, "hinge");
    assert.equal(laptop.affordance("lid").rides, "hinge");
  });
});
