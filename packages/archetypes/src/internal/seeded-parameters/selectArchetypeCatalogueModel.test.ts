import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineRandom } from "@automovie/engine";

import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import { createArchetypeDrawState } from "./createArchetypeDrawState";
import { drawArchetypeDimensions } from "./drawArchetypeDimensions";
import type { IArchetypeDrawState } from "./IArchetypeDrawState";
import { selectArchetypeCatalogueModel } from "./selectArchetypeCatalogueModel";

type Dimension = "width" | "length" | "mass" | "height";
type Cabinet = IArchetypeDrawState<Dimension>;
const UNITS: Record<Dimension, AutoMovieArchetypeDrawSession.Unit> = { width: "m", length: "m", mass: "kg", height: "m" };
const SIZES: Record<"small" | "large" | "tall", Partial<Record<Dimension, number>>> = {
  small: { length: 0.25, mass: 1 },
  large: { length: 0.5, mass: 2 },
  tall: { length: 0.75, mass: 3 },
};

/** The engine's seeded share of one axis of a producer's stream. */
function share(seed: number, producer: string, axis: string): number {
  const root: string = AutoMovieEngineRandom.deriveSeed(String(seed), "archetype", producer);
  return AutoMovieEngineRandom.createRandom(AutoMovieEngineRandom.deriveSeed(root, axis)).float(0);
}

describe("selectArchetypeCatalogueModel", (): void => {
  test("returns a requested entry whole, seeded or not", (): void => {
    for (const seed of [undefined, 7]) {
      const state: Cabinet = createArchetypeDrawState("cabinet", UNITS, seed);
      assert.deepEqual(selectArchetypeCatalogueModel("cabinet", state, "size", "tall", SIZES), {
        name: "tall",
        figures: SIZES.tall,
      });
    }
  });

  test("takes the first entry unseeded", (): void => {
    const state: Cabinet = createArchetypeDrawState("cabinet", UNITS, undefined);
    assert.equal(selectArchetypeCatalogueModel("cabinet", state, "size", undefined, SIZES).name, "small");
  });

  test("partitions each producer's axis stream evenly over the entries", (): void => {
    const names: ("small" | "large" | "tall")[] = ["small", "large", "tall"];
    for (const seed of [0, 3, 7, 31, 43, 503])
      for (const [producer, axis] of [
        ["cabinet", "size"],
        ["cabinet", "finish"],
        ["beam", "size"],
      ] satisfies [string, string][]) {
        const state: Cabinet = createArchetypeDrawState(producer, UNITS, seed);
        const expected = names[Math.floor(share(seed, producer, axis) * 3)]!;
        assert.equal(selectArchetypeCatalogueModel(producer, state, axis, undefined, SIZES).name, expected);
      }
  });

  test("draws a dependent selection only from the entries it is given", (): void => {
    const admitted = { short: { height: 0.1 }, medium: { height: 0.2 } };
    for (const seed of [0, 3, 7, 31, 43, 503]) {
      const state: Cabinet = createArchetypeDrawState("cabinet", UNITS, seed);
      selectArchetypeCatalogueModel("cabinet", state, "size", "small", SIZES);
      const expected = (["short", "medium"] satisfies ("short" | "medium")[])[Math.floor(share(seed, "cabinet", "height") * 2)]!;
      assert.equal(selectArchetypeCatalogueModel("cabinet", state, "height", undefined, admitted).name, expected);
    }
  });

  test("returns no entry for an absent or empty catalogue and refuses an unlisted name", (): void => {
    const state: Cabinet = createArchetypeDrawState("cabinet", UNITS, 7);
    for (const catalogue of [undefined, {}])
      assert.deepEqual(selectArchetypeCatalogueModel("cabinet", state, "size", undefined, catalogue), {
        name: undefined,
        figures: {},
      });
    assert.throws(() => selectArchetypeCatalogueModel("cabinet", state, "size", "small", {}), {
      domain: "archetype",
      kind: "parameter",
      axis: "size",
      feasible: { kind: "alternatives", values: [] },
    });
    assert.throws(
      () => selectArchetypeCatalogueModel<Dimension, keyof typeof SIZES | "huge">("cabinet", state, "size", "huge", SIZES),
      { kind: "parameter", axis: "size", feasible: { kind: "alternatives", values: ["small", "large", "tall"] } },
    );
    assert.deepEqual(state.models, {});
  });

  test("refuses a fixed dimension the entry supplies and admits an independent one", (): void => {
    for (const requested of ["large", undefined] satisfies ("large" | undefined)[]) {
      const state: Cabinet = createArchetypeDrawState("cabinet", UNITS, 7, { length: 0.4 });
      assert.throws(() => selectArchetypeCatalogueModel("cabinet", state, "size", requested, SIZES), {
        kind: "parameter",
        axis: "length",
        value: 0.4,
      });
    }
    const state: Cabinet = createArchetypeDrawState("cabinet", UNITS, 7, { height: 0.15 });
    assert.equal(selectArchetypeCatalogueModel("cabinet", state, "size", "small", SIZES).name, "small");
  });

  test("records the entry's figures over a band drawn before it", (): void => {
    const band: IAutoMovieArchetypeBand = { minimum: 1, maximum: 2, unit: "m", source: "fixture" };
    const state: Cabinet = createArchetypeDrawState("cabinet", UNITS, undefined);
    drawArchetypeDimensions("cabinet", state, { length: band, width: band });
    selectArchetypeCatalogueModel("cabinet", state, "size", "large", SIZES);
    assert.deepEqual(state.values, { length: 0.5, width: 1.5, mass: 2 });
    assert.deepEqual(state.bands, { width: band });
    assert.deepEqual(state.figures, { length: "size", mass: "size" });
    assert.deepEqual(state.given, { length: "m", width: "m", mass: "kg" });
    assert.deepEqual(state.models, { size: "large" });
  });
});
