import type { IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { humanTabletopDeal } from "./humanTabletopDeal";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("humanTabletopDeal", () => {
  test("deals each card round the seats in turn, lifted 4 cm", () => {
    const { chain, played } = recording();
    humanTabletopDeal(chain, { cards: ["c1", "c2", "c3"], seats: SEATS });
    assert.deepEqual(played, [
      ["pickUp", { prop: "c1", handle: "grip", hand: "right", lift: 0.04 }],
      ["putDown", { prop: "c1", to: SEATS[0], hand: "right" }],
      ["pickUp", { prop: "c2", handle: "grip", hand: "right", lift: 0.04 }],
      ["putDown", { prop: "c2", to: SEATS[1], hand: "right" }],
      ["pickUp", { prop: "c3", handle: "grip", hand: "right", lift: 0.04 }],
      ["putDown", { prop: "c3", to: SEATS[0], hand: "right" }],
    ]);
  });

  test("refuses a deal with no seat before anything is played", () => {
    const { chain, played } = recording();
    const result: ReturnType<typeof humanTabletopDeal> = humanTabletopDeal(chain, { cards: ["c1"], seats: [] });
    assert.equal(readMotionFinding(result).axis, "seats");
    assert.equal(result.value, chain);
    assert.deepEqual(played, []);
  });
});

/** Two seats at the table. */
const SEATS: IAutoMovieVector3[] = [
  { x: 0, y: 0.8, z: 1 },
  { x: 1, y: 0.8, z: 0 },
];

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
