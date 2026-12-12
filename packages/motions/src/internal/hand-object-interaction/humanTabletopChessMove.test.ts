import type { IAutoMovieMotionHumanTabletop, IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { humanTabletopChessMove } from "./humanTabletopChessMove";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("humanTabletopChessMove", () => {
  test("lifts the piece 5 cm and sets it by its base on the target square", () => {
    const { chain, played } = recording();
    assert.equal(requireMotionValue(humanTabletopChessMove(chain, { ...MOVE, to: "h3" })), chain);
    assert.deepEqual(played, [lift("knight"), onto("h3")]);
  });

  test("sets a captured piece aside before the capturing piece moves", () => {
    const { chain, played } = recording();
    assert.equal(requireMotionValue(humanTabletopChessMove(chain, { ...MOVE, to: "f3", capture: "pawn", aside: ASIDE })), chain);
    assert.deepEqual(played, [
      lift("pawn"),
      ["putDown", { prop: "pawn", to: ASIDE, hand: "right" }],
      lift("knight"),
      onto("f3"),
    ]);
  });

  test("refuses an illegal move before anything is played", () => {
    for (const [params, axis] of [
      [{ ...MOVE, to: "f3" }, "to"],
      [{ ...MOVE, to: "f3", capture: "pawn" }, "aside"],
      [{ ...MOVE, to: "h3", capture: "pawn", aside: ASIDE }, "capture"],
      [{ ...MOVE, piece: "queen" }, "piece"],
    ] as const) {
      const { chain, played } = recording();
      const result: ReturnType<typeof humanTabletopChessMove> = humanTabletopChessMove(chain, params);
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
      assert.deepEqual([finding.kind, finding.axis], ["parameter", axis]);
      assert.equal(result.value, chain);
      assert.deepEqual(played, [], axis);
    }
  });
});

const ASIDE: IAutoMovieVector3 = { x: 1, y: 0.8, z: 0 };

/** A knight on g1 and a pawn on f3, moved by the right hand. */
const MOVE: IAutoMovieMotionHumanTabletop.IChessMove = {
  board: "board",
  piece: "knight",
  to: "h3",
  occupancy: { g1: "knight", f3: "pawn" },
};

/** A chain that records each played action's name and parameters. */
function recording(): { chain: AutoMovieMotionHumanChain; played: unknown[] } {
  const played: unknown[] = [];
  const chain = {
    play(playing: { name: string; params: unknown }): AutoMovieMotionHumanChain {
      played.push([playing.name, playing.params]);
      return chain;
    },
  } as unknown as AutoMovieMotionHumanChain;
  return { chain, played };
}

/** A right-hand pick-up of a piece by its grip, lifted 5 cm. */
function lift(prop: string): unknown {
  return ["pickUp", { prop, handle: "grip", hand: "right", lift: 0.05 }];
}

/** The knight set by its base on a board square. */
function onto(square: string): unknown {
  return [
    "putDown",
    { prop: "knight", onto: { prop: "board", point: square, via: "base" }, hand: "right" },
  ];
}
