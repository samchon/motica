import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { prepareQuadrupedFootingArchetype } from "../quadruped-footing/prepareQuadrupedFootingArchetype";
import type { IQuadrupedTailBar } from "./IQuadrupedTailBar";
import { QUADRUPED_CAUDAL_LIMIT } from "./QUADRUPED_CAUDAL_LIMIT";
import { QUADRUPED_TAIL_REST } from "./QUADRUPED_TAIL_REST";
import { prepareCarryQuadrupedTail } from "./prepareCarryQuadrupedTail";
import { readQuadrupedTailBars } from "./readQuadrupedTailBars";
import { speciesQuadrupedArchetype } from "./speciesQuadrupedArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";

describe("prepareCarryQuadrupedTail", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 23));
  const carriers = ofQuadrupedCarriage(horse, speciesQuadrupedArchetype(horse));
  const identity: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
  /** A level floor at a height under the whole horse. */
  function floor(height: number): AutoMovieArchetypeQuadrupedFooting.IPlan {
    const plan = requireArchetypeFixture(prepareQuadrupedFootingArchetype(
      "horse",
      { planes: [{ id: "floor", origin: { x: 0, y: height, z: 0 }, x: [-10, 10], z: [-10, 10], slope: { x: 0, z: 0 } }] },
      false,
    ));
    assert.ok(plan !== undefined);
    return plan;
  }
  /** The caudal bars from the dock out; the placement is the identity. */
  function bars<Id extends string, D extends string>(model: AutoMovieArchetype<Id, D>): IQuadrupedTailBar[] {
    const read: IQuadrupedTailBar[] | undefined = readQuadrupedTailBars(model.parts)?.(model.parts);
    assert.ok(read !== undefined);
    return read;
  }
  /** The tail's lowest joint or end, in the world. */
  function low<Id extends string, D extends string>(model: AutoMovieArchetype<Id, D>): number {
    return Math.min(...bars(model).flatMap((bar: IQuadrupedTailBar): number[] => [bar.base.y, bar.tip.y]));
  }
  /** A bar's angle from the bar above it, or from its own neutral direction for the first, degrees. */
  function bend(bar: IQuadrupedTailBar, above: IQuadrupedTailBar): number {
    return (
      (AutoMovieEngineVector3.angleBetween(AutoMovieEngineVector3.subtract(bar.tip, bar.base), AutoMovieEngineVector3.subtract(above.tip, above.base)) * 180) /
      Math.PI
    );
  }

  test("leaves a tail that hangs clear of the ground untouched", (): void => {
    const carry = prepareCarryQuadrupedTail(horse, carriers, floor(0));
    assert.equal(carry(horse, identity), horse);
  });

  test("turns a tail its ground reaches up and back, off the ground", (): void => {
    // Ground raised to the tail's lowest end: that end no longer keeps its rest clearance.
    const before: number = low(horse);
    const carried = prepareCarryQuadrupedTail(horse, carriers, floor(before))(horse, identity);
    assert.notEqual(carried, horse);
    assert.ok(low(carried) > before);
  });

  test("drapes a tail the ground reaches halfway down: each far end rests on the ground unless its joint is at its limit", (): void => {
    const rest: IQuadrupedTailBar[] = bars(horse);
    const ground: number = (rest[0]!.base.y + rest[rest.length - 1]!.tip.y) / 2;
    const draped: IQuadrupedTailBar[] = bars(prepareCarryQuadrupedTail(horse, carriers, floor(ground))(horse, identity));
    let turnedAny: boolean = false;
    draped.forEach((bar: IQuadrupedTailBar, k: number): void => {
      const turned: number = Math.abs(bend(bar, k === 0 ? rest[0]! : draped[k - 1]!) - (k === 0 ? 0 : bend(rest[k]!, rest[k - 1]!)));
      turnedAny ||= turned > 1e-9;
      assert.ok(turned <= QUADRUPED_CAUDAL_LIMIT + 1e-9, `bar ${k} turned ${turned} degrees`);
      assert.ok(
        bar.tip.y >= ground + bar.radius + QUADRUPED_TAIL_REST - 1e-9 || turned >= QUADRUPED_CAUDAL_LIMIT - 1e-9,
        `bar ${k} ends at ${bar.tip.y} m over ground at ${ground} m, turned ${turned} degrees`,
      );
    });
    assert.ok(turnedAny);
  });

  test("moves no part but the caudal bars", (): void => {
    const carried = prepareCarryQuadrupedTail(horse, carriers, floor(low(horse)))(horse, identity);
    for (const part of horse.parts) {
      if (part.id === "tail" || part.id === "tailMiddle" || part.id === "tailTip" || part.transform === null) continue;
      const moved: IAutoMovieModelPart | undefined = carried.parts.find((each: IAutoMovieModelPart): boolean => each.id === part.id);
      assert.ok(moved !== undefined && moved.transform !== null);
      assert.ok(AutoMovieEngineVector3.distance(moved.transform.translation, part.transform.translation) <= 1e-9, part.id);
    }
  });
});
