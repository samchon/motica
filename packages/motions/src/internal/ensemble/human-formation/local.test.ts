import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanFormation } from "@automovie/interface";


import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { local } from "./local";

const spacing: IAutoMovieMotionHumanFormation.IBlockOffset = { lateral: 1, depth: 1.5 };
const frame: IAutoMovieMotionHumanFormation.IFrame = { kind: "fixed" as const, at: { x: 0, y: 0, z: 0 }, heading: 0 };

function formation(facing?: number, offset?: IAutoMovieMotionHumanFormation.IBlockOffset): IAutoMovieMotionHumanFormation {
  return {
    frame,
    blocks: [
      {
        layout: { kind: "line", ranks: 2, files: 3, spacing },
        count: 6,
        ...(facing === undefined ? {} : { facing }),
        ...(offset === undefined ? {} : { offset }),
      },
      { layout: { kind: "wedge", depth: 3, spacing }, count: 6 },
    ],
  };
}

describe("local", (): void => {
  test("numbers a line block file by file within each rank, then moves into the next block", (): void => {
    const f: IAutoMovieMotionHumanFormation = formation();
    assert.deepEqual([0, 2, 3, 5].map((i: number): number[] => {
      const spot: IAutoMovieMotionHumanFormation.ILocal = requireMotionValue(local(f, i));
      return [spot.block, spot.rank, spot.file];
    }), [
      [0, 0, 0],
      [0, 0, 2],
      [0, 1, 0],
      [0, 1, 2],
    ]);
    // A wedge's rank r holds 2r + 1 files: slots 0 | 1 2 3 | 4 5 ...
    assert.deepEqual([6, 7, 9, 10].map((i: number): number[] => {
      const spot: IAutoMovieMotionHumanFormation.ILocal = requireMotionValue(local(f, i));
      return [spot.block, spot.rank, spot.file];
    }), [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 2],
      [1, 2, 0],
    ]);
  });

  test("puts a later rank farther to the rear and spaces files by the lateral spacing", (): void => {
    const f: IAutoMovieMotionHumanFormation = formation();
    const first: IAutoMovieMotionHumanFormation.ILocal = requireMotionValue(local(f, 0));
    assert.ok(requireMotionValue(local(f, 3)).depth > first.depth);
    assert.ok(nclose(Math.abs(requireMotionValue(local(f, 1)).lateral - first.lateral), spacing.lateral));
  });

  test("turns the block by its facing as a heading turns, then moves it by its offset", (): void => {
    const plain: IAutoMovieMotionHumanFormation = formation();
    const turned: IAutoMovieMotionHumanFormation = formation(90, { lateral: 2, depth: -1 });
    for (const i of [0, 4, 5]) {
      const p: IAutoMovieMotionHumanFormation.ILocal = requireMotionValue(local(plain, i));
      const q: IAutoMovieMotionHumanFormation.ILocal = requireMotionValue(local(turned, i));
      assert.ok(nclose(q.lateral, 2 + p.depth) && nclose(q.depth, -1 - p.lateral), `${i}`);
      assert.equal(q.facing, 90);
    }
  });

  test("reports the original slot outside the formation", (): void => {
    const f: IAutoMovieMotionHumanFormation = formation();
    for (const index of [12, -1]) {
      const rejected: ReturnType<typeof local> = local(f, index);
      assert.ok(!rejected.success);
      assert.equal(rejected.value, null);
      assert.equal(rejected.errors[0]!.kind, "parameter");
      assert.equal(rejected.errors[0]!.axis, "slot");
      assert.equal(rejected.errors[0]!.value, index);
    }
  });
});
