import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineLunge } from "../../animals/AutoMovieArchetypeEquineLunge";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { rideEquineLungeArchetype } from "../equine-body-placement/rideEquineLungeArchetype";
import type { IEquineLungeLineHand } from "./IEquineLungeLineHand";
import { layerEquineLungeLine } from "./layerEquineLungeLine";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("layerEquineLungeLine", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 107));
  const params: AutoMovieArchetypeEquineLunge.IParams = {
    centre: { x: 0, z: 0 },
    radius: 10,
    bearing: 0,
    reins: [
      { side: "left", work: [{ gait: "walk", laps: 1 }] },
      { side: "right", work: [{ gait: "walk", laps: 1 }] },
    ],
    acceleration: 1,
    turn: 2,
    face: 1,
  };
  const lunge = requireArchetypeFixture(rideEquineLungeArchetype(horse, params));
  const hand: IEquineLungeLineHand = { height: 1.1, reach: 0.5, spread: 0.2 };
  /** The hand's point for a root and a share of the spread to the starting side. */
  function held(root: IAutoMovieVector3, aside: number): IAutoMovieVector3 {
    const out: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({ x: root.x, y: 0, z: root.z });
    const across: number = hand.spread * aside;
    return { x: out.x * hand.reach + out.z * across, y: hand.height, z: out.z * hand.reach - out.x * across };
  }
  const times: number[] = [0, lunge.duration / 4, lunge.duration / 2];

  test("holds the line a reach out from the centre toward the horse, a spread to the starting side", (): void => {
    for (const [side, aside] of [
      ["left", 1],
      ["right", -1],
    ] satisfies [AutoMovieArchetypeEquineLunge.Side, number][]) {
      const lined = requireArchetypeFixture(layerEquineLungeLine(lunge, "lead", params.centre, side, hand, 12));
      for (const t of times) assert.ok(AutoMovieEngineVector3.distance(lined.frame("lead", t).translation, held(lunge.at(t).placement.translation, aside)) <= 1e-9, `${side} at ${t}`);
    }
  });

  test("passes the line through the middle to the other hand over a change of rein", (): void => {
    const change = { from: 2, phase: 0.5 };
    const lined = requireArchetypeFixture(layerEquineLungeLine(lunge, "lead", params.centre, "left", hand, 12, change));
    // Before the change: the starting side; between the two passes: the middle; after both: the other side.
    for (const [t, aside] of [
      [1.5, 1],
      [2.75, 0],
      [3.5, -1],
    ] satisfies [number, number][])
      assert.ok(AutoMovieEngineVector3.distance(lined.frame("lead", t).translation, held(lunge.at(t).placement.translation, aside)) <= 1e-9, `t = ${t}`);
  });
});
