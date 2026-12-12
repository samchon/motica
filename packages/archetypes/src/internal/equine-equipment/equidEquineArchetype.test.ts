import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { HORSE_PROFILE } from "../quadruped-anatomy/HORSE_PROFILE";
import { equidEquineArchetype } from "./equidEquineArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("equidEquineArchetype", (): void => {
  test("builds a bare horse with mass matching the drawn body mass", (): void => {
    const draw = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
      "horse",
      AutoMovieArchetypeEquine.UNITS,
      13,
      {},
    );
    const bare = requireArchetypeFixture(equidEquineArchetype(HORSE_PROFILE, { tack: "bare" }, draw, []));
    assert.equal(bare.name, "untacked horse");
    assert.equal(bare.body.mass, bare.dimensions.mass);
    assert.ok(bare.affordances.every((a) => a.id !== "seat"));
  });

  test("adds saddle mass and seat affordance over the bare horse for the same seed", (): void => {
    const bareDraw = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
      "horse",
      AutoMovieArchetypeEquine.UNITS,
      13,
      {},
    );
    const saddleDraw = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
      "horse",
      AutoMovieArchetypeEquine.UNITS,
      13,
      {},
    );
    const bare = requireArchetypeFixture(equidEquineArchetype(HORSE_PROFILE, { tack: "bare" }, bareDraw, []));
    const saddled = requireArchetypeFixture(equidEquineArchetype(HORSE_PROFILE, { tack: "saddle" }, saddleDraw, []));
    assert.equal(saddled.name, "saddle horse");
    assert.equal(saddled.dimensions.withersHeight, bare.dimensions.withersHeight);
    assert.ok(saddled.body.mass > bare.body.mass);
    assert.ok(saddled.affordances.some((a) => a.id === "seat"));
  });
});
