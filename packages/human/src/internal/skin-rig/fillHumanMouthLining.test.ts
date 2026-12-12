import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieHumanMouthConstruction, IAutoMovieHumanOralAnatomy } from "@automovie/interface";

import { humanMouthCreate } from "../head/mouth/humanMouthCreate";
import { fillHumanMouthLining } from "./fillHumanMouthLining";
import { prepareHumanMouthLiningBinding } from "./prepareHumanMouthLiningBinding";

/** A generic adult head's mouth inputs, millimetres, the stomion at height 0 and the face's front near x = 90. */
const INPUTS: IAutoMovieHumanMouthConstruction.IInputs = {
  stomion: 0,
  width: 25,
  upper: 8,
  lower: 10,
  gap: 0,
  subnasale: 20,
  menton: [65, -45],
  cervical: [40, -45],
  sex: 0,
  gonion: 0,
  jaw: [-90, 20],
  contact: (u: number): number => -1.5 * u * u,
  front: (y: number, z: number): number => 90 - (z * z) / 60 - (y * y) / 200,
};

describe("fillHumanMouthLining", (): void => {
  const mouth: IAutoMovieHumanOralAnatomy = humanMouthCreate(INPUTS).mouth;
  const HEAD: number = 0;
  const JAW: number = 1;

  // A square grid facing forward, 1 mm apart, cut into right triangles: its
  // top row is skin on the head, its bottom row skin on the jaw, and the rows
  // between are lining.
  const columns: number = 9;
  const rows: number = 7;
  const positions: number[] = [];
  const coordinates: number[] = [];
  for (let r: number = 0; r < rows; ++r)
    for (let c: number = 0; c < columns; ++c) {
      positions.push(0.095, (r - 3) / 1000, (c - 4) / 1000);
      coordinates.push(r === 0 || r === rows - 1 ? 0 : 1, r, c);
    }
  const indices: number[] = [];
  for (let r: number = 0; r + 1 < rows; ++r)
    for (let c: number = 0; c + 1 < columns; ++c) {
      const a: number = r * columns + c;
      indices.push(a, a + 1, a + columns + 1, a, a + columns + 1, a + columns);
    }
  const count: number = rows * columns;

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Drive a one-row lining with a welded copy of its first sample. The whole lining is fixed by the rim.
   * @evidence contracts/development/testing.md#independent-expectations The first column lies on the head and the second on the jaw. Every copy of a column must keep its own rim's weight even with no harmonic unknowns.
   */
  test("the crease and its seam copies follow the rim without a free interior", (): void => {
    const boneIndices: number[] = new Array<number>(20).fill(JAW);
    boneIndices[0] = HEAD;
    const weights: number[] = new Array<number>(20).fill(0);
    for (let k: number = 0; k < 20; k += 4) weights[k] = 1;
    const result: ReturnType<typeof fillHumanMouthLining> = fillHumanMouthLining({
      positions: [
        0.095, 0, 0, 0.095, 0, 0.001,
        0.094, 0, 0, 0.094, 0, 0.001, 0.094, 0, 0,
      ],
      indices: [0, 1, 2, 1, 3, 4],
      coordinates: [0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0],
      owners: ["trunk", "band.mouth"],
      coincident: Int32Array.of(0, 1, 2, 3, 2),
      crease: new Map([[2, 0], [3, 1]]),
      mouth, boneIndices, weights,
    });
    assert.deepEqual([boneIndices[8], boneIndices[12], boneIndices[16]], [HEAD, JAW, HEAD]);
    assert.equal(result?.crease.get(4), 0);
  });

  test("the grid's lining lies between the fornices", (): void => {
    for (let v: number = columns; v < count - columns; ++v)
      assert.equal(
        prepareHumanMouthLiningBinding(mouth)([positions[3 * v]! * 1000, positions[3 * v + 1]! * 1000, positions[3 * v + 2]! * 1000]).bound,
        false,
      );
  });

  test("fills the lining with the harmonic field of its bounds", (): void => {
    const boneIndices: number[] = new Array<number>(4 * count).fill(HEAD);
    const weights: number[] = new Array<number>(4 * count).fill(0);
    for (let v: number = 0; v < count; ++v) {
      boneIndices[4 * v] = v < columns ? JAW : HEAD;
      weights[4 * v] = 1;
    }
    fillHumanMouthLining({
      positions,
      indices,
      coordinates,
      owners: ["trunk", "mouth.sac"],
      coincident: Int32Array.from({ length: count }, (_: unknown, v: number): number => v),
      mouth,
      boneIndices,
      weights,
    });
    for (let v: number = 0; v < count; ++v) {
      let sum: number = 0;
      let jaw: number = 0;
      for (let k: number = 0; k < 4; ++k) {
        assert.ok(weights[4 * v + k]! >= 0);
        sum += weights[4 * v + k]!;
        if (boneIndices[4 * v + k] === JAW) jaw += weights[4 * v + k]!;
      }
      assert.ok(Math.abs(sum - 1) < 1e-12, `vertex ${v} sums to one`);
      const row: number = Math.floor(v / columns);
      assert.ok(Math.abs(jaw - (rows - 1 - row) / (rows - 1)) < 1e-5, `vertex ${v} is linear in height`);
    }
  });
});
