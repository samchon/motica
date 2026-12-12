import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { IArchetypeDrawState } from "./IArchetypeDrawState";
import { recordDerivedArchetypeDimension } from "./recordDerivedArchetypeDimension";

const BAND: IAutoMovieArchetypeBand = { minimum: 1, maximum: 2, unit: "m", source: "fixture" };

test("replaces a drawn or catalogue dimension's provenance with its own unit", (): void => {
  const state: IArchetypeDrawState<"width" | "mass"> = {
    units: { width: "m", mass: "kg" },
    root: null,
    fixed: {},
    errors: undefined,
    values: { width: 1.5, mass: 2 },
    bands: { width: BAND },
    models: { size: "large" },
    figures: { mass: "size" },
    given: { width: "m", mass: "kg" },
  };
  assert.equal(recordDerivedArchetypeDimension(state, "width", 1.25), 1.25);
  assert.equal(recordDerivedArchetypeDimension(state, "mass", 3), 3);
  assert.deepEqual(state.values, { width: 1.25, mass: 3 });
  assert.deepEqual(state.bands, {});
  assert.deepEqual(state.figures, {});
  assert.deepEqual(state.given, { width: "m", mass: "kg" });
  // The catalogue's selection itself stays on record.
  assert.deepEqual(state.models, { size: "large" });
});
