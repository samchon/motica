import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeInstrument } from "../../music/AutoMovieArchetypeInstrument";
import { createInstrumentBuild } from "./createInstrumentBuild";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

type Drawn = Partial<Record<AutoMovieArchetypeInstrument.Dimension, number>>;

function build(kind: AutoMovieArchetypeInstrument.Kind, params: Partial<Record<AutoMovieArchetypeInstrument.Dimension, number>>, seed: number) {
  const seen: Drawn[] = [];
  const archetype = requireArchetypeFixture(createInstrumentBuild<AutoMovieArchetypeInstrument.Affordance>(kind, `a ${kind}`, params, seed, (builder, dimensions): void => {
    seen.push(dimensions);
    builder.box("body", AutoMovieEngineVector3.create(0.1, 0.1, 0.1), AutoMovieEngineVector3.create(0, 0.05, 0));
  }));
  const drawn: Drawn | undefined = seen[0];
  assert(drawn !== undefined && seen.length === 1, "the construction runs once");
  return { archetype, drawn };
}

describe("createInstrumentBuild", (): void => {
  test("sounds the bugle as metal and every other instrument as wood", (): void => {
    assert.equal(build("bugle", {}, 1).archetype.acoustic, "metal");
    for (const kind of ["guitar", "violin", "sideDrum", "uprightPiano"] satisfies ("guitar" | "violin" | "sideDrum" | "uprightPiano")[]) assert.equal(build(kind, {}, 1).archetype.acoustic, "wood", kind);
  });

  test("weighs the instrument at the mass it drew and hands the construction the same draw", (): void => {
    const { archetype, drawn } = build("violin", {}, 5);
    assert(drawn.mass !== undefined, "a mass is drawn");
    assert.equal(archetype.body.mass, drawn.mass);
    assert.deepEqual(archetype.dimensions, drawn);
  });

  test("draws the same instrument for the same seed and keeps an author's value", (): void => {
    assert.deepEqual(build("guitar", {}, 9).drawn, build("guitar", {}, 9).drawn);
    const scale: number | undefined = build("guitar", {}, 2).drawn.scale;
    assert(scale !== undefined, "a guitar draws its scale");
    assert.equal(build("guitar", { scale }, 3).drawn.scale, scale);
  });

  test("names the archetype as asked and refuses a dimension of another kind", (): void => {
    assert.equal(build("sideDrum", {}, 1).archetype.name, "a sideDrum");
    const keyHeight: number | undefined = build("uprightPiano", {}, 1).drawn.keyHeight;
    assert(keyHeight !== undefined, "the piano draws its key height");
    assertArchetypeRefused(
      createInstrumentBuild("guitar", "a guitar", { keyHeight }, 1, () => {
        assert.fail("a refused instrument must not enter geometry construction");
      }),
      { axis: "keyHeight", value: keyHeight },
    );
  });
});
