import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieBlendCrossJet, IAutoMovieConstructionSplitBand, IAutoMovieConstructionSplitBandTrace, IAutoMovieSolidSurface, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { stripConstructionSplitBand } from "./stripConstructionSplitBand";

// A radius-2 cylinder about the z axis whose stations run down from z0.
const tube = (z0: number): IAutoMovieSolidSurface => ({
  name: "child",
  orientation: 1,
  period: 2 * Math.PI,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
    success: true,
    value: {
      p: [2 * Math.cos(v), 2 * Math.sin(v), z0 - u],
      u: [0, 0, -1],
      v: [-2 * Math.sin(v), 2 * Math.cos(v), 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [-2 * Math.cos(v), -2 * Math.sin(v), 0],
    },
  }),
});
const N: number = 16;
// The loop: the radius-2 ring at z = 0; its ribbons point straight down.
const loop: AutoMovieVector3Tuple[] = Array.from({ length: N }, (_: unknown, k: number): AutoMovieVector3Tuple => [2 * Math.cos((2 * Math.PI * k) / N), 2 * Math.sin((2 * Math.PI * k) / N), 0]);
const down = (k: number, L: number): IAutoMovieResult<IAutoMovieBlendCrossJet, IAutoMovieGeometryError, null> => ({ success: true, value: { point: loop[k]!, first: [0, 0, -L], second: [0, 0, 0] } });
const child: IAutoMovieConstructionSplitBand.ISide = { surface: tube(-3), station: 0, into: 1 };

describe("stripConstructionSplitBand", () => {
  test("joins a ring to a coaxial child ring below with straight columns", () => {
    const out = stripConstructionSplitBand("strip", loop, down, [1, 0, 0], child);
    assert.ok(out.success, out.success ? "" : readGeometryFailureReason(out));
    if (!out.success) return;
    const strip: IAutoMovieConstructionSplitBand.IStrip = out.value;
    assert.equal(strip.columns.length, N);
    assert.equal(strip.loop.length, N);
    // The angle correspondence meets each loop point at the child's same phase.
    strip.childPhases.forEach((psi: number, k: number): void => {
      const d: number = Math.abs((((psi - (2 * Math.PI * k) / N) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
      assert.ok(d <= 1e-9, `${k}: ${psi}`);
    });
    strip.columns.forEach((column, k: number): void => {
      assert.ok(Math.abs(column.end.point[2] + 3) <= 1e-12, `${k}`);
      assert.ok(Math.hypot(column.end.point[0], column.end.point[1]) - 2 <= 1e-12, `${k}`);
    });
    assert.deepEqual(strip.outward, [1, 0, 0]);
    assert.equal(strip.field.length, N);
    assert.ok(strip.scale.applied > 0 && strip.scale.applied <= 1);
    assert.deepEqual(strip.scale.backward, []);
  });

  test("refuses a column whose loop point is the child's rail point", () => {
    const events: IAutoMovieConstructionSplitBandTrace.IEvent[] = [];
    const out = stripConstructionSplitBand("strip", loop, down, [1, 0, 0], { ...child, surface: tube(0) }, undefined, "length", "common", [], (e) => events.push(e));
    const reason: string = "column 0: the loop point and the child's rail point coincide or the child's station speed vanishes";
    assert.deepEqual(readGeometryRefusal(out), reason);
    assert.deepEqual(events, [{ kind: "refusal", stage: "columns", reason, pass: null }]);
  });

  test("refuses a column where the child's station speed vanishes", () => {
    const events: IAutoMovieConstructionSplitBandTrace.IEvent[] = [];
    const flat: IAutoMovieSolidSurface = { ...tube(-3), jet: (u: number, v: number) => ({ ...tube(-3).jet(u, v), u: [0, 0, 0] }) };
    const out = stripConstructionSplitBand("strip", loop, down, [1, 0, 0], { ...child, surface: flat }, undefined, "angle", "common", [], (e) => events.push(e));
    const reason: string = "column 0: the loop point and the child's rail point coincide or the child's station speed vanishes";
    assert.deepEqual(readGeometryRefusal(out), reason);
    assert.deepEqual(events, [{ kind: "refusal", stage: "columns", reason, pass: null }]);
  });

  test("passes on its near reader's refusal", () => {
    const events: IAutoMovieConstructionSplitBandTrace.IEvent[] = [];
    const out = stripConstructionSplitBand("strip", loop, () => (refuseGeometry("construction", "no ribbon")), [1, 0, 0], child, undefined, "angle", "common", [], (e) => events.push(e));
    assert.deepEqual(readGeometryRefusal(out), "no ribbon");
    assert.deepEqual(events, [{ kind: "refusal", stage: "columns", reason: "no ribbon", pass: null }]);
  });
});
