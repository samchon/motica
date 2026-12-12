import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { ZERO } from "../world-axes/ZERO";
import type { IArmourProfileCell } from "./IArmourProfileCell";
import type { IArmourProfileProfile } from "./IArmourProfileProfile";
import { distanceArmourCell } from "./distanceArmourCell";
import { helmetArmourCells } from "./helmetArmourCells";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const WALL: number = 0.002;

function unfitted(
  kind: "openHelmet" | "closedHelmet" | "brimmedHelmet",
  model: AutoMovieArchetypeArmour.Model,
  record: IAutoMovieVector3,
): IArmourProfileProfile {
  return {
    kind,
    model,
    fitted: false,
    record,
    outer: record,
    inner: { x: record.x - 2 * WALL, y: record.y, z: record.z - 2 * WALL },
    plate: WALL,
    pad: 0.019,
    wall: WALL,
  };
}

function placed(cell: IArmourProfileCell): readonly IAutoMovieVector3[] {
  const rotation: IArmourProfileCell["rotation"] = cell.rotation;
  return rotation === undefined
    ? cell.points
    : cell.points.map(
        (p: IAutoMovieVector3): IAutoMovieVector3 =>
          AutoMovieEngineQuaternion.rotateVector(rotation, p),
      );
}

function extreme(
  cells: readonly IArmourProfileCell[],
  axis: "x" | "y" | "z",
  sign: 1 | -1,
): number {
  let best: number = -Infinity;
  for (const cell of cells)
    for (const p of placed(cell)) best = Math.max(best, sign * p[axis]);
  return sign * best;
}

function bowl(cells: readonly IArmourProfileCell[]): readonly IArmourProfileCell[] {
  return cells.filter((c: IArmourProfileCell): boolean => c.id.startsWith("bowl-"));
}

describe("helmetArmourCells", (): void => {
  test("meets an unfitted record's height, width and depth with its bowl", (): void => {
    const record: IAutoMovieVector3 = { x: 0.286, y: 0.241, z: 0.337 };
    const cells: readonly IArmourProfileCell[] = requireArchetypeFixture(helmetArmourCells(
      unfitted("openHelmet", "met26453", record),
    ));
    for (const axis of ["x", "y", "z"] satisfies ("x" | "y" | "z")[]) {
      assert.ok(Math.abs(extreme(cells, axis, 1) - record[axis] / 2) < 1e-12, axis);
      assert.ok(Math.abs(extreme(cells, axis, -1) + record[axis] / 2) < 1e-12, axis);
    }
  });

  test("opens each record's face as its museum piece survives", (): void => {
    // Six rows of sixteen facets; the two rows below the equator are open
    // across the front half on an open helmet, a front quarter on the
    // visorless armet, and a viewing slit on the visored pieces.
    const rows: readonly [
      "openHelmet" | "closedHelmet",
      AutoMovieArchetypeArmour.Model,
      number,
    ][] = [
      ["openHelmet", "met26453", 96 - 16],
      ["openHelmet", "met25388", 96 - 4],
      ["closedHelmet", "met23232", 96 - 8],
      ["closedHelmet", "met26508", 96 - 4],
    ];
    for (const [kind, model, count] of rows)
      assert.equal(
        bowl(requireArchetypeFixture(helmetArmourCells(unfitted(kind, model, { x: 0.22, y: 0.29, z: 0.3 }))))
          .length,
        count,
        model,
      );
  });

  test("rims a brimmed helmet with sixteen brim cells out to the record's ellipse", (): void => {
    const record: IAutoMovieVector3 = { x: 0.2381, y: 0.27, z: 0.343 };
    const cells: readonly IArmourProfileCell[] = requireArchetypeFixture(helmetArmourCells(
      unfitted("brimmedHelmet", "met26512", record),
    ));
    const brim: readonly IArmourProfileCell[] = cells.filter(
      (c: IArmourProfileCell): boolean => c.id.startsWith("brim-"),
    );
    assert.equal(brim.length, 16);
    assert.ok(Math.abs(extreme(brim, "x", 1) - record.x / 2) < 1e-12);
    assert.ok(Math.abs(extreme(brim, "z", -1) + record.z / 2) < 1e-12);
    assert.equal(bowl(cells).length, 4 * 16, "a brimmed bowl stops at its equator");
  });

  test("keeps a fitted bowl's every inner face outside the padded head", (): void => {
    const radius: number = 0.1 + 0.019;
    const outer: number = 2 * (radius + WALL);
    const fitted: IArmourProfileProfile = {
      kind: "closedHelmet",
      model: "met26508",
      fitted: true,
      record: { x: 0.222, y: 0.298, z: 0.337 },
      outer: { x: outer, y: outer, z: outer },
      inner: { x: 2 * radius, y: outer, z: 2 * radius },
      plate: WALL,
      pad: 0.019,
      wall: WALL,
    };
    let nearest: number = Infinity;
    for (const cell of bowl(requireArchetypeFixture(helmetArmourCells(fitted)))) {
      const points: readonly IAutoMovieVector3[] = placed(cell);
      nearest = Math.min(
        nearest,
        distanceArmourCell(points.slice(points.length / 2), ZERO),
      );
    }
    assert.ok(nearest >= radius - 1e-12, `${nearest} m`);
  });
});
