import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieViewOutline, IAutoMovieViewSectionField } from "@automovie/interface";

import { create } from "../../curve/engineViewOutline/create";
import { readMissingGeometryRefusal } from "../../test/engine/geometry/readMissingGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { jet } from "./jet";

// Two knots make the natural cubic a line: 2 + 0.2 s over [0, 10].
const line: IAutoMovieViewOutline.IOutline = (() => {
  const out: IAutoMovieViewOutline.IResult = create({
    knots: [
      { site: "low", station: 0, value: 2 },
      { site: "high", station: 10, value: 4 },
    ],
  });
  if (!out.success) throw new Error(out.errors.map(({ reason }) => reason).join("\n"));
  return out.value;
})();
// An outline refuses only stations outside its parameter's domain: the same line on an angle parameter over [-1, 11].
const bounded: IAutoMovieViewOutline.IOutline = (() => {
  const out: IAutoMovieViewOutline.IResult = create({
    knots: [
      { site: "low", station: 0, value: 2 },
      { site: "high", station: 10, value: 4 },
    ],
    parameter: { type: "angle", bottom: -1, top: 11 },
  });
  if (!out.success) throw new Error(out.errors.map(({ reason }) => reason).join("\n"));
  return out.value;
})();

describe("jet", () => {
  test("reads a line's value, slope and zero curvature", () => {
    for (const s of [0, 3.5, 10]) {
      const out: IAutoMovieViewSectionField.IStationJet = requireGeometryValue(jet(line, s, "extent 0"));
      assert.ok(Math.abs(out[0] - (2 + 0.2 * s)) < 1e-12, `${s}`);
      assert.ok(Math.abs(out[1] - 0.2) < 1e-12, `${s}`);
      assert.ok(Math.abs(out[2]) < 1e-12, `${s}`);
    }
  });

  test("names the outline in a refusal outside its domain", () => {
    assert.match(readMissingGeometryRefusal(jet(bounded, 11.5, "extent 2")), /^extent 2: /);
  });
});
