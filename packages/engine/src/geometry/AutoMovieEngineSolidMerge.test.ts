import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieLoftContract,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidJoin,
  IAutoMovieSolidRail,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import {
  AutoMovieEngineSolidIntersectionTrace,
  AutoMovieEngineSolidMerge,
} from "../index";
import { HumanSolidShapes } from "../internal/test/engine/HumanSolidShapes";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";

describe("AutoMovieEngineSolidMerge.create", (): void => {
  /**
   * `AutoMovieEngineSolidMerge.create` names the premise its rail solve failed,
   * with that solve's numbers, and a join's `explain(t)` explains a found rail
   * with the same numbers as `rail(t)`.
   *
   * Fixture: a column of radius 20 standing on the floor plane z = 0, seeded at
   * phase 0, 48 columns, tolerance 1e-12.
   *
   * Scenarios:
   *
   * 1. A part rail at station -5, behind the contact, is refused with a `rails`
   *    diagnostic naming "does not lie on its kept side", "station -5" and
   *    "facing 1".
   * 2. Rails of width 8 on both faces solve: at the first curve point the
   *    explanation has no refusal, facing 1, side 1, lambda 8 within 1e-6, and
   *    the rail of `rail(t)` (the same s and host face).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the failed kept-side premise and the successful rail's matching explanation.
   * @evidence contracts/development/testing.md#behavioral-verification Creates a join with a backward part rail and another with admitted widths, then checks diagnostic text and returned rail and explanation data.
   * @evidence contracts/development/testing.md#independent-expectations Station −5 lies behind contact on the written side. The successful rail's prescribed width 8 fixes lambda, and both read routes describe the same chart root.
   */
  test("`AutoMovieEngineSolidMerge.create` names the premise its rail solve failed, with that solve's numbers, and a join's `explain(t)` explains a found rail with the same numbers as `rail(t)`", (): void => {
    const r: number = 20;
    const part: IAutoMovieSolidSurface = HumanSolidShapes.cylinder(
      "column",
      [0, 0, 0],
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0],
      r,
    );
    const host: IAutoMovieSolidSurface = HumanSolidShapes.plane(
      "floor",
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    );
    const savedSurface = { ...host, faces: undefined };
    const savedAtlas: IAutoMovieSolidAtlas =
      AutoMovieEngineSolidIntersectionTrace.atlas(savedSurface);
    assert.ok(savedAtlas.faces[0] === savedSurface, "a surface's stray faces key does not select the atlas mode");
    assert.ok(AutoMovieEngineSolidIntersectionTrace.atlas(savedAtlas) === savedAtlas &&
        AutoMovieEngineSolidIntersectionTrace.atlas({
          type: "atlas",
          atlas: savedAtlas,
        }) === savedAtlas, "legacy and tagged atlases retain the same object");
    const mixedHost: IAutoMovieSolidSurface & IAutoMovieSolidAtlas = {
      ...host,
      ...savedAtlas,
    };
    // `IAutoMovieSolidHost.IInput`: an untagged host with a `jet` reader is a
    // surface, so its atlas is that one face.
    assert.ok(AutoMovieEngineSolidIntersectionTrace.atlas(mixedHost).faces[0] === mixedHost, "an untagged host with a jet reader reads as a surface");
    function merge(
      width: IAutoMovieSolidJoin.IInput["width"],
    ): IAutoMovieSolidJoin.IResult {
      return AutoMovieEngineSolidMerge.create({
        part,
        host: { type: "surface", surface: host },
        seed: { phi: 0, s: 0.5, y: r - 0.4, theta: 0.3 },
        count: 48,
        tolerance: 1e-12,
        grazing: 0.05,
        width,
      });
    }

    // 1.
    const refused: IAutoMovieSolidJoin.IResult = merge({
      part: { type: "station", station: -5 },
      host: (): number => 8,
    });
    assert.equal(refused.join, null, "no join");
    const rails: IAutoMovieLoftContract.IDiagnostic | undefined =
      refused.diagnostics.find(
        (d: IAutoMovieLoftContract.IDiagnostic): boolean =>
          d.contract === "rails",
      );
    for (const words of [
      "does not lie on its kept side",
      "station -5",
      "facing 1",
    ])
      assert.ok(rails !== undefined && rails.detail.includes(words), `names ${words}`);

    // 2.
    const solved: IAutoMovieSolidJoin.IResult = merge({
      part: { type: "sampled", width: (): number => 8 },
      host: (): number => 8,
    });
    if (solved.join === null)
      throw new Error(solved.diagnostics.map((d) => d.detail).join("; "));
    const t: number = solved.join.curve.points[0]!.t;
    const read: IAutoMovieSolidRail.IExplanation | null = solved.join.explain(t);
    const rail = requireGeometryValue(solved.join.rail(t));
    if (read === null || read.rail === null || rail === null)
      throw new Error(`no explained rail at ${t}`);
    assert.equal(read.refusal, null, "no refusal");
    assert.ok(Math.abs(read.quantities.facing! - 1) <= 1e-9, "facing 1");
    assert.equal(read.quantities.side, 1, "side 1");
    assert.ok(Math.abs(read.quantities.lambda! - 8) <= 1e-6, "lambda 8");
    assert.ok(Math.abs(read.rail.s - rail.s) <= 1e-12 &&
        read.rail.hostFace === rail.hostFace, "same rail");
  });
});
