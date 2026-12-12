import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBodyMeasure, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeDensity } from "../../core/AutoMovieArchetypeDensity";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";
import type { IArmourProfileCell } from "./IArmourProfileCell";
import { armourMailWall } from "./armourMailWall";
import { createArmourProfile } from "./createArmourProfile";
import { torsoArmourCells } from "./torsoArmourCells";

const RECORD: IAutoMovieVector3 = { x: 1.43, y: 0.915, z: 0.62 };

/** The steel volume of axis-aligned box cells. */
function volume(cells: readonly IArmourProfileCell[]): number {
  let sum: number = 0;
  for (const cell of cells)
    sum += span(cell, "x") * span(cell, "y") * span(cell, "z");
  return sum;
}

function span(cell: IArmourProfileCell, axis: "x" | "y" | "z"): number {
  const values: number[] = cell.points.map((p: IAutoMovieVector3): number => p[axis]);
  return Math.max(...values) - Math.min(...values);
}

describe("armourMailWall", (): void => {
  const fits: readonly [string, Partial<IAutoMovieBodyMeasure> | undefined][] = [
    ["unfitted", undefined],
    ["fitted", { chestBreadth: 0.34, chestDepth: 0.24 }],
  ];
  for (const [label, measure] of fits)
    test(`gives the ${label} shirt's walls exactly the record mass in steel`, (): void => {
      const mass: number = 9.0719;
      const cells: readonly IArmourProfileCell[] = torsoArmourCells(
        requireArchetypeFixture(createArmourProfile(
          "mail",
          "met34324",
          { height: RECORD.y, width: RECORD.x, depth: RECORD.z, mass },
          measure,
        )),
      );
      assert.ok(
        Math.abs(volume(cells) * AutoMovieArchetypeDensity.STEEL - mass) < 1e-9,
      );
    });

  test("refuses more steel than the record's whole box could hold", (): void => {
    const solid: number = RECORD.x * RECORD.y * RECORD.z * AutoMovieArchetypeDensity.STEEL;
    for (const fitted of [false, true])
      assert.ok(isArchetypeError(requireArchetypeFinding(
        armourMailWall(fitted ? { ...RECORD, x: 0.34 } : RECORD, RECORD, 2 * solid, fitted),
      )));
  });

  test("refuses a fitted body as broad as the record's spread", (): void => {
    assert.ok(isArchetypeError(requireArchetypeFinding(armourMailWall({ ...RECORD, x: RECORD.x }, RECORD, 9, true))));
  });

  test("refuses a fitted body whose shell outgrows the record's depth", (): void => {
    assert.ok(isArchetypeError(requireArchetypeFinding(armourMailWall({ ...RECORD, x: 0.34 }, RECORD, 9.0719, true))));
  });
});
