import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieQuaternion, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeEquineBank } from "../../animals/AutoMovieArchetypeEquineBank";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IQuadrupedRidePoseGoal } from "./IQuadrupedRidePoseGoal";
import { prepareGoalEquineBankArchetype } from "./prepareGoalEquineBankArchetype";

// One slide from 0 s to 10 s, sitting down over 2 s and rising over 2 s.
const WINDOWS: AutoMovieArchetypeEquineBank.IWindow[] = [{ from: 0, to: 10, entry: 2, exit: 2, sit: 20 }];
// The hind hoof hangs 1 m below its hip, 0.1 m ahead of it.
const NEUTRAL: IAutoMovieVector3 = { x: 0.2, y: -1, z: -0.5 };
const ATTACHMENT: IAutoMovieVector3 = { x: 0.2, y: 0, z: -0.6 };
const GOAL: IQuadrupedRidePoseGoal = { x: 0.3, z: 0.4, lift: 0.08, fold: 30 };
const STILL: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

// Level ground 1.2 m down, recording where each hoof asks to land.
function ground(): { plan: Pick<AutoMovieArchetypeQuadrupedFooting.IPlan, "landing">; asked: IAutoMovieVector3[] } {
  const asked: IAutoMovieVector3[] = [];
  return {
    asked,
    plan: {
      landing: (point: IAutoMovieVector3, rotation: IAutoMovieQuaternion): ReturnType<AutoMovieArchetypeQuadrupedFooting.IPlan["landing"]> => {
        asked.push(point);
        return { success: true, value: { surface: "ground", depth: 0, point: { ...point, y: -1.2 }, normal: { x: 0, y: 1, z: 0 }, rotation } };
      },
    },
  };
}

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

describe("prepareGoalEquineBankArchetype", (): void => {
  test("keeps the gait's goal outside a slide or without footing", (): void => {
    const { plan } = ground();
    const goal = prepareGoalEquineBankArchetype(WINDOWS, NEUTRAL, ATTACHMENT, plan);
    assert.equal(requireArchetypeFixture(goal(-1, GOAL, STILL)), GOAL);
    assert.equal(requireArchetypeFixture(goal(10, GOAL, STILL)), GOAL);
    const bare = prepareGoalEquineBankArchetype(WINDOWS, NEUTRAL, ATTACHMENT, undefined);
    assert.equal(requireArchetypeFixture(bare(5, GOAL, STILL)), GOAL);
  });

  test("tucks the hoof TUCK of its hang forward under the hip, on the face, hock folded HOCK", (): void => {
    const { plan, asked } = ground();
    const sat = requireArchetypeFixture(prepareGoalEquineBankArchetype(WINDOWS, NEUTRAL, ATTACHMENT, plan)(5, GOAL, STILL));
    const tucked = -0.5 + AutoMovieArchetypeEquineBank.TUCK * 1;
    assert.ok(sat.x !== undefined, "the sitting goal sets its X");
    near(sat.x, 0.2);
    near(sat.z, tucked);
    assert.deepEqual(asked, [{ x: 0.2, y: -1, z: tucked }]);
    assert.deepEqual(sat.surface, { point: { x: 0.2, y: -1.2, z: tucked }, normal: { x: 0, y: 1, z: 0 } });
    near(sat.lift, 0);
    near(sat.fold, AutoMovieArchetypeEquineBank.HOCK);
    assert.ok(sat.orientation !== undefined, "the sitting goal orients the hoof");
    near(Math.abs(sat.orientation.w), 1);
  });

  test("blends from the gait's goal by the slide's share while sitting down", (): void => {
    const { plan } = ground();
    // Halfway through the entry the minimum-jerk share is one half.
    const half = requireArchetypeFixture(prepareGoalEquineBankArchetype(WINDOWS, NEUTRAL, ATTACHMENT, plan)(1, GOAL, STILL));
    assert.ok(half.x !== undefined, "the blended goal sets its X");
    near(half.x, 0.25);
    near(half.z, (0.4 + (-0.5 + AutoMovieArchetypeEquineBank.TUCK)) / 2);
    near(half.lift, 0.04);
    near(half.fold, 15 + AutoMovieArchetypeEquineBank.HOCK / 2);
  });

  test("asks the footing in the world and reads its landing back in the body's frame", (): void => {
    const { plan, asked } = ground();
    // Placed 10 m along +X, turned a quarter about +Y: model +X is world -Z.
    const placement: IAutoMovieTransform = {
      translation: { x: 10, y: 0, z: 0 },
      rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const sat = requireArchetypeFixture(prepareGoalEquineBankArchetype(WINDOWS, NEUTRAL, ATTACHMENT, plan)(5, GOAL, placement));
    const tucked = -0.5 + AutoMovieArchetypeEquineBank.TUCK;
    const [query] = asked;
    assert.ok(query !== undefined, "the footing is asked");
    near(query.x, 10 + tucked);
    near(query.y, -1);
    near(query.z, -0.2);
    const surface = sat.surface;
    assert.ok(surface !== undefined && surface !== null, "the footing lands the hoof");
    near(surface.point.x, 0.2);
    near(surface.point.y, -1.2);
    near(surface.point.z, tucked);
    near(surface.normal.y, 1);
  });
});
