import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieGaitTable } from "@automovie/interface";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { admitQuadrupedGaitRows } from "./admitQuadrupedGaitRows";

describe("admitQuadrupedGaitRows", (): void => {
  test("copies speed-ordered rows with their optional contacts", (): void => {
    const rows: IAutoMovieGaitTable.IRow[] = [
      { speed: 1, stride: 1, deviation: 0.1, stance: 0.6 },
      { speed: 2, stride: 0.8, deviation: 0, stance: 0.4, hindStance: 0.3, stances: { fore: 0.35 } },
    ];
    const admitted: IAutoMovieGaitTable.IRow[] = requireArchetypeFixture(admitQuadrupedGaitRows(rows, "rows"));
    assert.deepEqual(admitted, rows);
    assert.notEqual(admitted[1], rows[1]);
    assert.notEqual(admitted[1]?.stances, rows[1]?.stances);
  });

  test("refuses each malformed row on the axis of its first fault", (): void => {
    const row: IAutoMovieGaitTable.IRow = { speed: 1, stride: 1, deviation: 0, stance: 0.5 };
    for (const [label, rows, axis] of [
      ["no rows", [], "rows"],
      ["a zero speed", [{ ...row, speed: 0 }], "rows[0].speed"],
      ["a repeated speed", [row, row], "rows[1].speed"],
      ["a stance as long as the stride", [{ ...row, stance: 1 }], "rows[0]"],
      ["a spread as long as the stride", [{ ...row, deviation: 1 }], "rows[0]"],
      ["a hind stance as long as the stride", [{ ...row, hindStance: 1 }], "rows[0].hindStance"],
      ["a zero fore contact", [{ ...row, stances: { fore: 0 } }], "rows[0].stances.fore"],
      ["a NaN fore contact", [{ ...row, stances: { fore: Number.NaN } }], "rows[0].stances.fore"],
      ["a hind contact past the stride", [{ ...row, stances: { hind: 1.5 } }], "rows[0].stances.hind"],
    ] as const)
      assertArchetypeRefused(admitQuadrupedGaitRows(rows, "rows"), { axis }, label);
  });
});
