import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineRandom } from "@automovie/engine";

import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { IArchetypeDrawState } from "./IArchetypeDrawState";
import { createArchetypeDrawState } from "./createArchetypeDrawState";
import { drawArchetypeDimensions } from "./drawArchetypeDimensions";

const WIDTH: IAutoMovieArchetypeBand = {
  minimum: 1,
  maximum: 2,
  unit: "m",
  source: "fixture",
};
const UNITS: Record<"width" | "height", AutoMovieArchetypeDrawSession.Unit> = { width: "m", height: "m" };
type PanelDraw = IArchetypeDrawState<keyof typeof UNITS>;

test("admits both fixed band endpoints and reports the range outside them", (): void => {
  for (const width of [1, 2]) {
    const state: PanelDraw = createArchetypeDrawState("panel", UNITS, 7, {
      width,
    });
    assert.deepEqual(drawArchetypeDimensions("panel", state, { width: WIDTH }), {
      width,
    });
  }
  for (const width of [0.99, 2.01]) {
    const state: PanelDraw = createArchetypeDrawState("panel", UNITS, 7, {
      width,
    });
    assert.throws(
      () => drawArchetypeDimensions("panel", state, { width: WIDTH }),
      {
        domain: "archetype",
        archetype: "panel",
        kind: "parameter",
        axis: "width",
        value: width,
        feasible: { kind: "range", minimum: 1, maximum: 2, unit: "m" },
      },
    );
  }
});

test("reports the valid dimensions when an override belongs to another variant", (): void => {
  const panel = { width: WIDTH };
  const family = { panel, post: { height: WIDTH } };
  const fixed: PanelDraw = createArchetypeDrawState("panel", UNITS, undefined, {
    height: 1,
  });

  assert.throws(
    () => drawArchetypeDimensions("panel", fixed, panel, family),
    {
      domain: "archetype",
      archetype: "panel",
      kind: "parameter",
      axis: "height",
      value: 1,
      feasible: { kind: "alternatives", values: ["width"] },
    },
  );
  const omitted: PanelDraw = createArchetypeDrawState("panel", UNITS, undefined, {
    height: undefined,
  });
  assert.deepEqual(drawArchetypeDimensions("panel", omitted, panel, family), {
    width: 1.5,
  });
});

test("refuses a bound expressed in the wrong unit for its dimension", (): void => {
  const state: PanelDraw = createArchetypeDrawState("panel", UNITS, undefined);
  assert.throws(
    () =>
      drawArchetypeDimensions("panel", state, {
        width: { ...WIDTH, unit: "kg" },
      }),
    /draws width in "kg", but declares it in "m"/,
  );
});

test("keeps the recorded catalogue value and provenance after drawing its band", (): void => {
  const state: IArchetypeDrawState<"width"> = {
    units: { width: "m" },
    root: null,
    fixed: {},
    errors: undefined,
    values: { width: 1.75 },
    bands: {},
    models: { size: "wide" },
    figures: { width: "size" },
    given: { width: "m" },
  };
  assert.deepEqual(drawArchetypeDimensions("panel", state, { width: WIDTH }), {
    width: 1.5,
  });
  assert.deepEqual(state.values, { width: 1.75 });
  assert.deepEqual(state.bands, {});
  assert.deepEqual(state.figures, { width: "size" });
});

/** The engine's seeded share for one dimension of a producer's stream. */
function share(seed: number, producer: string, name: string): number {
  const root: string = AutoMovieEngineRandom.deriveSeed(String(seed), "archetype", producer);
  return AutoMovieEngineRandom.createRandom(AutoMovieEngineRandom.deriveSeed(root, name)).float(0);
}

test("takes the band's midpoint unseeded, halving first when the endpoint sum overflows", (): void => {
  const end: number = 2 ** 1023;
  const state: PanelDraw = createArchetypeDrawState("beam", UNITS, undefined);
  assert.deepEqual(
    drawArchetypeDimensions("beam", state, {
      width: { ...WIDTH, minimum: end, maximum: end },
      height: { ...WIDTH, minimum: end, maximum: 1.5 * end },
    }),
    { width: end, height: 1.25 * end },
  );
});

test("draws a seeded value at its share of the band, also when the width overflows", (): void => {
  const end: number = 2 ** 1023;
  for (const seed of [0, 7, 503]) {
    const state: PanelDraw = createArchetypeDrawState("beam", UNITS, seed);
    const drawn = drawArchetypeDimensions("beam", state, {
      width: WIDTH,
      height: { ...WIDTH, minimum: -end, maximum: end },
    });
    assert.equal(drawn.width, 1 + share(seed, "beam", "width"));
    assert.equal(drawn.height, (2 * share(seed, "beam", "height") - 1) * end);
  }
});

test("records each drawn value with its band and unit", (): void => {
  const state: PanelDraw = createArchetypeDrawState("panel", UNITS, undefined, { height: 1.25 });
  drawArchetypeDimensions("panel", state, { width: WIDTH, height: WIDTH });
  assert.deepEqual(state.values, { width: 1.5, height: 1.25 });
  assert.deepEqual(state.bands, { width: WIDTH, height: WIDTH });
  assert.deepEqual(state.given, { width: "m", height: "m" });
});
