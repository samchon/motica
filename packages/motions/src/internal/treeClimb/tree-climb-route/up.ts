import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieVector3,
} from "@automovie/interface";

import { GET_UP_POSES } from "../../floor-support/recovery/GET_UP_POSES";
import { BRANCH_TRANSFER } from "../tree-climb-route-forms/BRANCH_TRANSFER";
import { HOLDS } from "../tree-climb-route-forms/HOLDS";
import { HOOK } from "../tree-climb-route-forms/HOOK";
import { HUG as TREE_CLIMB_ROUTE_FORMS_HUG } from "../tree-climb-route-forms/HUG";
import { SPLAY } from "../tree-climb-route-forms/SPLAY";
import { STEPS } from "../tree-climb-route-forms/STEPS";
import { walkHeights } from "../tree-climb-route-forms/walkHeights";
import type { IBranch } from "../tree-limbs/IBranch";
import type { ITree } from "../tree-limbs/ITree";
import { face as treeLimbsFace } from "../tree-limbs/face";
import { on as treeLimbsOn } from "../tree-limbs/on";
import { refusal } from "../tree-limbs/refusal";
import type { IHold } from "./IHold";
import type { IStance } from "./IStance";

/*
 * A tree climb's stances on staged points of the tree, one hand or foot moving
 * at a time: the route up grips the lowest branch from the ground, walks the
 * feet up the bole, hooks a heel over the branch and stands on it, then for
 * each higher branch moves the hands up to the next hold and steps the feet up;
 * the descent replays it reversed. Every stance is checked against the
 * branches' loads with the body's weight shared evenly by its bearing
 * contacts.
 */

/**
 * The stances from the ground to standing on a branch, before expansion.
 *
 * @param body The canonical motion body.
 * @param tree The tree.
 * @param ground The feet's standing holds at the start.
 * @param toward Unit horizontal from the bole's axis toward the climber.
 * @param top The branch stood on at the end.
 * @returns Stances or the finding for an absent or unreachable branch.
 */
export function up(
  body: IAutoMovieMotionHumanBody,
  tree: ITree,
  ground: readonly IHold[],
  toward: IAutoMovieVector3,
  top: number,
  filmTime: number,
): IAutoMovieResult<IStance[], IAutoMovieMotionError, null> {
  if (!Number.isInteger(top) || top < 0 || top >= tree.branches.length)
    return refusal(
      "branch",
      top,
      `the tree has branches 0 to ${tree.branches.length - 1}`,
      filmTime,
    );
  const measure: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const WALK: readonly [number, number] =
    walkHeights(measure);
  const lowest: IBranch = tree.branches[0]!;
  const reach: number =
    measure.shoulderHeight + measure.upperArm + measure.forearm;
  const height: number = lowest.root.y - tree.bole.foot.y;
  if (height > reach)
    return refusal(
      "branch",
      0,
      `the lowest branch is ${height.toFixed(3)} m up, beyond the ${reach.toFixed(3)} m standing reach`,
      filmTime, lowest.root,
    );
  // The climber faces the bole: their right is to the right of -toward.
  // A lowest branch that runs more along that facing than across it (one
  // pointing at the climber) is climbed facing across it, as a horizontal
  // bar orthogonal to the body is (`across`): the climber's right then
  // runs along the branch, so every hold is sided by that facing.
  const facing: IAutoMovieVector3 = { x: toward.z, y: 0, z: -toward.x };
  const along: boolean =
    Math.abs(AutoMovieEngineVector3.dot(lowest.direction, facing)) <
    Math.SQRT1_2;
  const right: IAutoMovieVector3 = along
    ? AutoMovieEngineVector3.scale(lowest.direction, -1)
    : facing;
  function sided(
    branch: IBranch,
    pair: readonly [number, number],
  ): Record<AutoMovieHumanSide, number> {
    return AutoMovieEngineVector3.dot(branch.direction, right) >= 0
      ? { left: pair[0], right: pair[1] }
      : { left: pair[1], right: pair[0] };
  }
  function grip(branch: IBranch, side: AutoMovieHumanSide): IHold {
    const out: number = sided(branch, HOLDS)[side];
    return {
      part: `${side}Hand`,
      kind: "grip",
      key: `${side}Hand@b${branch.index}`,
      point: treeLimbsOn(branch, out, 0),
      normal: { x: 0, y: 1, z: 0 },
      branch: { index: branch.index, out },
    };
  }
  function stand(branch: IBranch, side: AutoMovieHumanSide): IHold {
    const out: number = sided(branch, STEPS)[side];
    return {
      part: `${side}Foot`,
      kind: "bear",
      key: `${side}Foot@b${branch.index}`,
      point: treeLimbsOn(branch, out, 1),
      normal: { x: 0, y: 1, z: 0 },
      branch: { index: branch.index, out },
    };
  }
  function bole(
    side: AutoMovieHumanSide,
    height: number,
    hand: boolean,
  ): IHold {
    const aside: number =
      (side === "right" ? 1 : -1) *
      (hand ? TREE_CLIMB_ROUTE_FORMS_HUG : SPLAY);
    const point: IAutoMovieVector3 = treeLimbsFace(tree, height, toward, aside);
    return {
      part: `${side}${hand ? "Hand" : "Foot"}`,
      kind: hand ? "grip" : "bear",
      key: `${side}${hand ? "Hand" : "Foot"}@bole${height.toFixed(3)}`,
      point,
      normal: AutoMovieEngineVector3.normalize({
        x: point.x - tree.bole.foot.x,
        y: 0,
        z: point.z - tree.bole.foot.z,
      }),
    };
  }
  // Standing on branch k the hands take the next branch, unless its grips
  // lie further round or out than an arm from the feet; then they hug the
  // bole at shoulder height.
  const arm: number = measure.upperArm + measure.forearm;
  function hands(k: number): IHold[] {
    const next: IBranch | undefined = tree.branches[k + 1];
    const feet: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      stand(tree.branches[k]!, "left").point,
      stand(tree.branches[k]!, "right").point,
    )(0.5);
    const grips: IHold[] =
      next === undefined ? [] : [grip(next, "left"), grip(next, "right")];
    if (
      grips.length > 0 &&
      grips.every(
        (hold: IHold): boolean =>
          Math.hypot(hold.point.x - feet.x, hold.point.z - feet.z) <= arm,
      )
    )
      return grips;
    const at: number =
      tree.branches[k]!.root.y - tree.bole.foot.y + measure.shoulderHeight;
    return [bole("left", at, true), bole("right", at, true)];
  }
  const left: IHold = ground.find(
    (hold: IHold): boolean => hold.part === "leftFoot",
  )!;
  const rightFoot: IHold = ground.find(
    (hold: IHold): boolean => hold.part === "rightFoot",
  )!;
  // The route onto a branch climbed facing across it: the feet step one at
  // a time from where they stand to under the branch beside its root, the
  // bar a hand's length ahead of the shoulders' plane (provisional: a
  // pull-up's bar just ahead of the face), the hands take it side by side,
  // the left heel hooks over it with the right foot still on the floor, so
  // three contacts bear throughout, and the body stands on it. No step on
  // the bole: it stands to the climber's side.
  function across(from: IHold, to: IHold): IStance[] {
    // At yaw zero the body faces +Z and its anatomical right is -X.
    const ahead: IAutoMovieVector3 = { x: right.z, y: 0, z: -right.x };
    const under: IAutoMovieVector3 = treeLimbsOn(
      lowest,
      (HOLDS[0] + HOLDS[1]) / 2,
      0,
    );
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      { x: under.x, y: from.point.y, z: under.z },
      ahead,
      -measure.hand,
    );
    function placed(hold: IHold, side: AutoMovieHumanSide): IHold {
      return {
        ...hold,
        key: `${hold.key}@across`,
        point: AutoMovieEngineVector3.addScaled(
          centre,
          right,
          (side === "right" ? 1 : -1) * SPLAY,
        ),
      };
    }
    const leftFloor: IHold = placed(from, "left");
    const rightFloor: IHold = placed(to, "right");
    const grips: IHold[] = [grip(lowest, "left"), grip(lowest, "right")];
    // The steps on the bole are on its face toward where the climber now
    // stands, under the grip.
    const facingBole: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x: centre.x - tree.bole.foot.x,
      y: 0,
      z: centre.z - tree.bole.foot.z,
    });
    function step(side: AutoMovieHumanSide, height: number): IHold {
      const point: IAutoMovieVector3 = treeLimbsFace(
        tree,
        height,
        facingBole,
        (side === "right" ? 1 : -1) * SPLAY,
      );
      return {
        part: `${side}Foot`,
        kind: "bear",
        key: `${side}Foot@bole${height.toFixed(3)}@across`,
        point,
        normal: AutoMovieEngineVector3.normalize({
          x: point.x - tree.bole.foot.x,
          y: 0,
          z: point.z - tree.bole.foot.z,
        }),
      };
    }
    return [
      { holds: [from, to], event: "floor", prefer: GET_UP_POSES.stood },
      {
        holds: [leftFloor, to],
        event: "stepLeft",
        prefer: GET_UP_POSES.stood,
      },
      {
        holds: [leftFloor, rightFloor],
        event: "stepRight",
        prefer: GET_UP_POSES.stood,
      },
      { holds: [leftFloor, rightFloor, ...grips], event: "grip" },
      {
        holds: [step("left", WALK[0]), step("right", WALK[1]), ...grips],
        event: "walkUp",
      },
      // The heel hooks at the near foothold, by the root and the hands,
      // the nearest of the branch's top a heel lifted from the bole reaches.
      {
        holds: [
          {
            ...stand(lowest, "left"),
            key: `leftFoot@b${lowest.index}@hook`,
            point: treeLimbsOn(lowest, STEPS[0], 1),
            branch: {
              index: lowest.index,
              out: STEPS[0],
            },
          },
          step("right", WALK[1]),
          ...grips,
        ],
        event: "hook",
        prefer: HOOK,
      },
      {
        holds: [stand(lowest, "left"), stand(lowest, "right"), ...hands(0)],
        event: "stand0",
        // The feet arrive while the hands still grip this branch. Keep the
        // climber folded until the hands can move up to standing height.
        approach: BRANCH_TRANSFER,
        prefer: GET_UP_POSES.stood,
      },
    ];
  }
  const stances: IStance[] = along
    ? across(left, rightFoot)
    : [
        {
          holds: [left, rightFoot],
          event: "floor",
          prefer: GET_UP_POSES.stood,
        },
        {
          holds: [left, rightFoot, grip(lowest, "left"), grip(lowest, "right")],
          event: "grip",
        },
        {
          holds: [
            bole("left", WALK[0], false),
            bole("right", WALK[1], false),
            grip(lowest, "left"),
            grip(lowest, "right"),
          ],
          event: "walkUp",
        },
        {
          holds: [
            stand(lowest, "left"),
            bole("right", WALK[1], false),
            grip(lowest, "left"),
            grip(lowest, "right"),
          ],
          event: "hook",
          prefer: HOOK,
        },
        {
          holds: [stand(lowest, "left"), stand(lowest, "right"), ...hands(0)],
          event: "stand0",
          prefer: GET_UP_POSES.stood,
        },
      ];
  for (let k: number = 1; k <= top; k++) {
    const branch: IBranch = tree.branches[k]!;
    const below: IBranch = tree.branches[k - 1]!;
    stances.push({
      holds: [stand(branch, "left"), stand(below, "right"), ...hands(k - 1)],
      event: `step${k}`,
    });
    stances.push({
      holds: [stand(branch, "left"), stand(branch, "right"), ...hands(k)],
      event: `stand${k}`,
      prefer: GET_UP_POSES.stood,
    });
  }
  return { success: true, value: stances };
}
