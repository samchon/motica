import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMoviePose,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { mirrored as humanArmMirrorMirrored } from "../../arm-trajectory/human-arm-mirror/mirrored";
import { mirrorHumanLimbGoal } from "../../bone-symmetry/mirrorHumanLimbGoal";
import type { IFitted } from "./IFitted";
import { prepareFitted } from "./prepareFitted";

/**
 * A pair's goals, and how many times anything copied them whole: a goal's
 * `planted` flag is read by no arm fit, only by a copy of the whole goal, such
 * as the mirror image's (`mirrorHumanLimbGoal`) or the left arm's own fit
 * framing its goal into the right arm's frame (`frameHumanLimbGoal`).
 */
function goals(
  right: IAutoMovieVector3,
  left: IAutoMovieVector3,
): {
  goals: Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal>;
  copies: () => number;
} {
  let copies: number = 0;
  function goal(point: IAutoMovieVector3, side: number): IAutoMovieHumanLimbGoal {
    const out: IAutoMovieHumanLimbGoal = {
      point,
      bend: { x: 0.4 * side, y: -0.2, z: -0.3 },
    };
    Object.defineProperty(out, "planted", {
      enumerable: true,
      get: (): undefined => {
        ++copies;
        return undefined;
      },
    });
    return out;
  }
  return {
    goals: { right: goal(right, -1), left: goal(left, 1) },
    copies: (): number => copies,
  };
}

/**
 * A fit read back through the mirror: its pose mirrored, its arms exchanged.
 */
function reflected(fitted: IFitted): IFitted {
  return {
    pose: humanArmMirrorMirrored({ pose: fitted.pose, others: [] }).pose,
    seeds: { left: fitted.seeds.right, right: fitted.seeds.left },
    values: { left: fitted.values.right, right: fitted.values.left },
  };
}

describe("prepareFitted", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const fitted: ReturnType<typeof prepareFitted> = prepareFitted(body);
  const rest: IAutoMoviePose = { skeleton: body.skeleton.id, root: null, joints: [] };
  // The body faces +z with its left toward +x; the right hand's goal first.
  const pairs: readonly (readonly [string, IAutoMovieVector3, IAutoMovieVector3])[] = [
    ["hands apart", { x: -0.3, y: 1.1, z: 0.3 }, { x: 0.3, y: 1.05, z: 0.32 }],
    ["hands crossed", { x: 0.15, y: 1.1, z: 0.25 }, { x: -0.15, y: 1.1, z: 0.25 }],
    ["hands together", { x: 0, y: 1.1, z: 0.3 }, { x: 0, y: 1.1, z: 0.3 }],
    ["forearms crossed", { x: 0.35, y: 1.1, z: 0.35 }, { x: -0.35, y: 1.1, z: 0.35 }],
  ];
  for (const [name, right, left] of pairs)
    test(`${name}: a pair and its mirror image give mirror images to the bit`, () => {
      const own: ReturnType<typeof goals> = goals(right, left);
      const out: IFitted = requireMotionValue(fitted(rest, own.goals));
      const back: IFitted = requireMotionValue(fitted(
        humanArmMirrorMirrored({ pose: rest, others: [] }).pose,
        {
          left: mirrorHumanLimbGoal(own.goals.right),
          right: mirrorHumanLimbGoal(own.goals.left),
        },
      ));
      assert.deepStrictEqual(reflected(back), out);
    });

  test("a pair whose arms keep apart builds no mirror image", () => {
    // Only the left arm's own fit copies its goal, into the right arm's frame;
    // the mirror image would copy both goals again.
    const own: ReturnType<typeof goals> = goals(pairs[0]![1], pairs[0]![2]);
    requireMotionValue(fitted(rest, own.goals));
    assert.equal(own.copies(), 1);
  });
});
