import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { ZERO } from "../world-axes/ZERO";
import { ARMOUR_PALM_SHARE } from "./ARMOUR_PALM_SHARE";
import type { IArmourProfileCell } from "./IArmourProfileCell";
import type { IArmourProfileProfile } from "./IArmourProfileProfile";
import { distanceArmourCell } from "./distanceArmourCell";
import { limbArmourCells } from "./limbArmourCells";

const WALL: number = 0.002;

function profile(
  kind: "gauntlet" | "vambrace" | "greave",
  model: AutoMovieArchetypeArmour.Model,
  fitted: boolean,
): IArmourProfileProfile {
  const outer: IAutoMovieVector3 = fitted
    ? { x: 0.084, y: 0.27, z: 0.084 }
    : { x: 0.1, y: 0.27, z: 0.12 };
  return {
    kind,
    model,
    fitted,
    record: { x: 0.1, y: 0.27, z: 0.12 },
    outer,
    inner: { x: outer.x - 2 * WALL, y: outer.y, z: outer.z - 2 * WALL },
    plate: WALL,
    pad: 0,
    wall: WALL,
  };
}

/** A cell's corners in model space, its reuse rotation applied. */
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

function thumb(cells: readonly IArmourProfileCell[]): readonly IArmourProfileCell[] {
  return cells.filter((c: IArmourProfileCell): boolean => c.id.startsWith("thumb-"));
}

describe("limbArmourCells", (): void => {
  test("rings an unfitted guard with sixteen walls meeting its record ellipse", (): void => {
    const cells: readonly IArmourProfileCell[] = limbArmourCells(
      profile("vambrace", "met24896", false),
    );
    assert.equal(cells.length, 16);
    assert.ok(cells.every((c: IArmourProfileCell): boolean => c.id.startsWith("guard-")));
    for (const [axis, half] of [
      ["x", 0.05],
      ["y", 0.135],
      ["z", 0.06],
    ] satisfies ["x" | "y" | "z", number][]) {
      assert.ok(Math.abs(extreme(cells, axis, 1) - half) < 1e-12, axis);
      assert.ok(Math.abs(extreme(cells, axis, -1) + half) < 1e-12, axis);
    }
  });

  test("lays every fitted wall's inner face on the limb's radius", (): void => {
    const fitted: IArmourProfileProfile = profile("greave", "met22970", true);
    const cavity: number = fitted.inner.x / 2;
    for (const cell of limbArmourCells(fitted)) {
      const points: readonly IAutoMovieVector3[] = placed(cell);
      const inner: readonly IAutoMovieVector3[] = points.slice(points.length / 2);
      assert.ok(Math.abs(distanceArmourCell(inner, ZERO) - cavity) < 1e-9, cell.id);
    }
  });

  test("cuffs a gauntlet's wrist third at +Y and closes its fingers and thumb toward -Y, the thumb on +Z, each on its bone", (): void => {
    const cells: readonly IArmourProfileCell[] = limbArmourCells(
      profile("gauntlet", "met23255", false),
    );
    const of = (prefix: string): readonly IArmourProfileCell[] =>
      cells.filter((c: IArmourProfileCell): boolean => c.id.startsWith(prefix));
    const cuff: readonly IArmourProfileCell[] = of("cuff-");
    const hand: readonly IArmourProfileCell[] = of("hand-");
    const fingers: readonly IArmourProfileCell[] = of("fingers-");
    assert.equal(cuff.length, 16);
    assert.equal(cells.length, 16 + 4 + 5 + 5);
    // The cuff spans the third at the wrist end, up the arm.
    assert.ok(Math.abs(extreme(cuff, "y", -1) - 0.135 / 3) < 1e-12);
    assert.ok(Math.abs(extreme(cuff, "y", 1) - 0.135) < 1e-12);
    // The fingers part from the back of the hand at the palm's share of the
    // length from the wrist end, and close at the fingertips.
    const knuckle: number = 0.135 - 0.27 * ARMOUR_PALM_SHARE;
    assert.ok(Math.abs(extreme(hand, "y", -1) - knuckle) < 1e-12);
    assert.ok(Math.abs(extreme(hand, "y", 1) - 0.135 / 3) < 1e-12);
    assert.ok(Math.abs(extreme(fingers, "y", 1) - knuckle) < 1e-12);
    assert.ok(Math.abs(extreme(fingers, "y", -1) + 0.135) < 1e-12);
    assert.deepEqual(
      cells
        .filter((c: IArmourProfileCell): boolean => c.id.endsWith("-tip"))
        .map((c: IArmourProfileCell): string => c.id),
      ["fingers-tip", "thumb-tip"],
    );
    assert.ok(extreme(thumb(cells), "z", -1) > 0, "the thumb on +Z");
    assert.ok(
      [...cuff, ...hand].every((c: IArmourProfileCell): boolean => c.bone === undefined) &&
        fingers.every((c: IArmourProfileCell): boolean => c.bone === "MiddleProximal") &&
        thumb(cells).every((c: IArmourProfileCell): boolean => c.bone === "ThumbProximal"),
    );
    // Each hand wall has its mirror across X, the back and the palm, so one
    // shape fits either hand.
    const box = (c: IArmourProfileCell): string =>
      [extreme([c], "x", -1), extreme([c], "x", 1), extreme([c], "y", -1), extreme([c], "y", 1), extreme([c], "z", -1), extreme([c], "z", 1)]
        .map((v: number): string => v.toFixed(12))
        .join();
    const mirrored = (c: IArmourProfileCell): string =>
      [-extreme([c], "x", 1), -extreme([c], "x", -1), extreme([c], "y", -1), extreme([c], "y", 1), extreme([c], "z", -1), extreme([c], "z", 1)]
        .map((v: number): string => v.toFixed(12))
        .join();
    const walls: readonly IArmourProfileCell[] = [...hand, ...fingers, ...thumb(cells)];
    const boxes: Set<string> = new Set(walls.map(box));
    for (const wall of walls) assert.ok(boxes.has(mirrored(wall)), `${wall.id} has its mirror`);
  });
});
