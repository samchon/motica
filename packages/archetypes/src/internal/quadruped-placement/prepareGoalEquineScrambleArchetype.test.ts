import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeEquineScramble } from "../../animals/AutoMovieArchetypeEquineScramble";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { prepareQuadrupedFootingArchetype } from "../quadruped-footing/prepareQuadrupedFootingArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IQuadrupedRidePoseGoal } from "./IQuadrupedRidePoseGoal";
import { prepareGoalEquineScrambleArchetype } from "./prepareGoalEquineScrambleArchetype";

const IDENTITY: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

/** Level ground at y = 0 that refuses a foothold beyond `edge` along z. */
function ground(edge: number = Infinity): AutoMovieArchetypeQuadrupedFooting.IPlan {
  const prepared = requireArchetypeFixture(prepareQuadrupedFootingArchetype("horse", {
    planes: [{ id: "ground", origin: { x: 0, y: 0, z: 0 }, x: [-10, 10], z: [-10, edge], slope: { x: 0, z: 0 } }],
  }, false));
  assert(prepared !== undefined);
  return prepared;
}

describe("prepareGoalEquineScrambleArchetype", (): void => {
  // A scramble from 0 s to 4 s, half a second in and out, in four one-second bounds while the body moves 1 m/s along z.
  const window: AutoMovieArchetypeEquineScramble.IWindow = {
    from: 0,
    to: 4,
    entry: 0.5,
    exit: 0.5,
    bounds: [0, 1, 2, 3, 4],
    place: (t: number): IAutoMovieTransform => ({ ...IDENTITY, translation: { x: 0, y: 0, z: t } }),
  };
  const neutral: IAutoMovieVector3 = { x: 0.3, y: 0, z: 0.8 };
  const attachment: IAutoMovieVector3 = { x: 0.3, y: 1.2, z: 0.8 };
  const goal: IQuadrupedRidePoseGoal = { x: 0.1, z: 0.5, lift: 0.2, fold: 0.1 };

  test("passes a goal through without a window or a footing, and outside every window", (): void => {
    assert.equal(requireArchetypeFixture(prepareGoalEquineScrambleArchetype([], true, neutral, attachment, ground())(1, goal, IDENTITY)), goal);
    assert.equal(requireArchetypeFixture(prepareGoalEquineScrambleArchetype([window], true, neutral, attachment, undefined)(1, goal, IDENTITY)), goal);
    const fore = prepareGoalEquineScrambleArchetype([window], true, neutral, attachment, ground());
    for (const t of [-1, 0, 4.5]) assert.equal(requireArchetypeFixture(fore(t, goal, IDENTITY)), goal, `${t} s`);
  });

  test("stands a fore on its bound's landing from the middle and swings it there, raised by the reach, before", (): void => {
    const fore = prepareGoalEquineScrambleArchetype([window], true, neutral, attachment, ground());
    // The second bound releases at 0.5 s (half a bound early) and lands at its middle, 1.5 s.
    const standing = requireArchetypeFixture(fore(1.75, goal, IDENTITY));
    assert.ok(Math.abs((standing.x ?? Number.NaN) - 0.3) <= 1e-12 && Math.abs(standing.z - 2.3) <= 1e-12);
    assert.ok(standing.lift === 0 && standing.fold === 0);
    assert.ok(standing.surface !== undefined && vclose(standing.surface.point, { x: 0.3, y: 0, z: 2.3 }, 1e-12));
    // A quarter bound in, the swing is halfway and at its apex.
    const swinging = requireArchetypeFixture(fore(1.25, goal, IDENTITY));
    assert.ok(Math.abs(swinging.z - 1.8) <= 1e-12);
    assert.ok(Math.abs(swinging.lift - AutoMovieArchetypeEquineScramble.REACH * 1.2) <= 1e-12);
    assert.ok(Math.abs(swinging.fold - AutoMovieArchetypeEquineScramble.FOLD) <= 1e-12);
  });

  test("stands a hind on its bound's release until the middle and pushes it to the bound's end after", (): void => {
    const hind = prepareGoalEquineScrambleArchetype([window], false, neutral, attachment, ground());
    const standing = requireArchetypeFixture(hind(1.25, goal, IDENTITY));
    assert.ok(Math.abs(standing.z - 1.8) <= 1e-12 && standing.lift === 0);
    // Three quarters in, the swing from 1 s's foothold to 2 s's is halfway and at its apex.
    const swinging = requireArchetypeFixture(hind(1.75, goal, IDENTITY));
    assert.ok(Math.abs(swinging.z - 2.3) <= 1e-12);
    assert.ok(Math.abs(swinging.lift - AutoMovieArchetypeEquineScramble.PUSH * 1.2) <= 1e-12);
  });

  test("blends in over the entry by minimum jerk, halfway at its middle", (): void => {
    const fore = prepareGoalEquineScrambleArchetype([window], true, neutral, attachment, ground());
    // At 0.25 s the first bound's swing, from 0 s's foothold (0.8 m) to 0.5 s's (1.3 m), is halfway and at its apex.
    const entering = requireArchetypeFixture(fore(0.25, goal, IDENTITY));
    assert.ok(Math.abs(entering.z - (goal.z + (1.05 - goal.z) / 2)) <= 1e-12);
    assert.ok(Math.abs((entering.x ?? Number.NaN) - (0.1 + (0.3 - 0.1) / 2)) <= 1e-12);
    const apex: number = AutoMovieArchetypeEquineScramble.REACH * 1.2;
    assert.ok(Math.abs(entering.lift - (goal.lift + (apex - goal.lift) / 2)) <= 1e-12);
  });

  test("defers a fixed footing's refused foothold to the second that reads it", (): void => {
    // Footholds beyond 3 m refuse: the third bound's landing (2.5 s → 3.3 m) and every later one.
    const fore = prepareGoalEquineScrambleArchetype([window], true, neutral, attachment, ground(3), true);
    assert.ok(Math.abs(requireArchetypeFixture(fore(1.75, goal, IDENTITY)).z - 2.3) <= 1e-12);
    const result = fore(2.75, goal, IDENTITY);
    assert(!result.success);
    assert.equal(result.value, goal);
    assert.equal(result.errors[0]?.path, "$input.footing");
    assert.equal(result.errors[0]?.location?.filmTime, 2.5);
    assert.deepEqual(result.errors[0]?.location?.point, { x: 0.3, y: 0, z: 3.3 });
  });
});
