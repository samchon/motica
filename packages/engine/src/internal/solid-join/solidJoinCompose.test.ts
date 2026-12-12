import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftContract, IAutoMovieSolidJoin, IAutoMovieSolidRail, IAutoMovieSolidSurface } from "@automovie/interface";

import { HumanSolidShapes } from "../test/engine/HumanSolidShapes";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidJoinCompose } from "./solidJoinCompose";

// A column of radius 20 standing on the floor plane z = 0, seeded at phase 0.
const RADIUS: number = 20;
const COLUMN: IAutoMovieSolidSurface = HumanSolidShapes.cylinder("column", [0, 0, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0], RADIUS);
const FLOOR: IAutoMovieSolidSurface = HumanSolidShapes.plane("floor", [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);

function merge(width: IAutoMovieSolidJoin.IInput["width"]): IAutoMovieSolidJoin.IResult {
  return solidJoinCompose(
    {
      part: COLUMN,
      host: { type: "surface", surface: FLOOR },
      seed: { phi: 0, s: 0.5, y: RADIUS - 0.4, theta: 0.3 },
      count: 48,
      tolerance: 1e-12,
      grazing: 0.05,
      width,
    },
    "outside",
    false,
  );
}

describe("solidJoinCompose", (): void => {
  test("names the refused rail premise with its numbers", (): void => {
    const refused: IAutoMovieSolidJoin.IResult = merge({ part: { type: "station", station: -5 }, host: (): number => 8 });
    assert.equal(refused.join, null);
    const rails: IAutoMovieLoftContract.IDiagnostic | undefined = refused.diagnostics.find((d: IAutoMovieLoftContract.IDiagnostic): boolean => d.contract === "rails");
    for (const words of ["does not lie on its kept side", "station -5", "facing 1"]) assert.ok(rails !== undefined && rails.detail.includes(words), words);
  });

  test("explains a solved rail with the numbers of the rail reader", (): void => {
    const solved: IAutoMovieSolidJoin.IResult = merge({ part: { type: "sampled", width: (): number => 8 }, host: (): number => 8 });
    if (solved.join === null) throw new Error(solved.diagnostics.map((d: IAutoMovieLoftContract.IDiagnostic): string => d.detail).join("; "));
    const t: number = solved.join.curve.points[0]!.t;
    const read: IAutoMovieSolidRail.IExplanation | null = solved.join.explain(t);
    const rail = requireGeometryValue(solved.join.rail(t));
    if (read === null || read.rail === null || rail === null) throw new Error(`no explained rail at ${t}`);
    assert.equal(read.refusal, null);
    assert.ok(Math.abs(read.quantities.facing! - 1) <= 1e-9);
    assert.equal(read.quantities.side, 1);
    assert.ok(Math.abs(read.quantities.lambda! - 8) <= 1e-6);
    assert.ok(Math.abs(read.rail.s - rail.s) <= 1e-12 && read.rail.hostFace === rail.hostFace);
  });
});
