import type { IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { humanTabletopLay } from "./humanTabletopLay";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("humanTabletopLay", () => {
  test("lays each card on its own place and rotation, lifted 4 cm", () => {
    const { chain, played } = recording();
    humanTabletopLay(chain, {
      cards: ["c1", "c2"],
      places: [
        { at: A, rotation: FLAT },
        { at: B, rotation: TURNED },
      ],
      hand: "left",
    });
    assert.deepEqual(played, [
      ["pickUp", { prop: "c1", handle: "grip", hand: "left", lift: 0.04 }],
      ["putDown", { prop: "c1", to: A, rotation: FLAT, hand: "left" }],
      ["pickUp", { prop: "c2", handle: "grip", hand: "left", lift: 0.04 }],
      ["putDown", { prop: "c2", to: B, rotation: TURNED, hand: "left" }],
    ]);
  });

  test("refuses two cards on one place before anything is played", () => {
    const { chain, played } = recording();
    const result: ReturnType<typeof humanTabletopLay> = humanTabletopLay(chain, { cards: ["c1", "c2"], places: [{ at: A, rotation: FLAT }] });
    assert.equal(readMotionFinding(result).axis, "places");
    assert.equal(result.value, chain);
    assert.deepEqual(played, []);
  });
});

const A: IAutoMovieVector3 = { x: 0, y: 0.8, z: 1 };
const B: IAutoMovieVector3 = { x: 0.1, y: 0.8, z: 1 };
const FLAT: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const TURNED: IAutoMovieQuaternion = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };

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
