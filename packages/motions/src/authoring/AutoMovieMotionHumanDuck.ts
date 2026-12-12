import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDuck,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { duckPrepareBowed } from "../internal/duck/duckPrepareBowed";
import { duckPrepareDepth } from "../internal/duck/duckPrepareDepth";
import { duckUnder } from "../internal/duck/duckUnder";

/**
 * Lowers the head under an overhead edge (a lintel, a car's roof rail, a low
 * branch): the spine, the neck and the head bow first, and the hips drop into
 * the knees only when the full bow is not enough.
 *
 * Use it for a body that passes under something it would otherwise strike
 * with the head: walking through a low doorway, getting into or out of a car,
 * ducking a branch. It moves only the trunk, the head and, for a drop, the
 * hips and the legs; the law moves the root under the edge (a walk, a step, a
 * seat) as it would anyway. For a deliberate crouch with no edge to clear, use
 * `AutoMovieMotionHumanTrunk.crouch`; for a bow from the hips as a gesture,
 * `AutoMovieMotionHumanTrunk.bow`.
 *
 * The duck is the least that keeps every collider of the head a margin below
 * the edge's plane (the plane through the edge's point square to its normal):
 * each bowing joint (`BOW`) takes one share of the flexion its range leaves,
 * the least share that clears found by bisection; where the full bow does not
 * clear, the hips drop by the rest, a drop lowering the head one for one, with
 * the feet planted where the posture puts them. Skill and seed change nothing.
 */
export namespace AutoMovieMotionHumanDuck {
  /** The joints a duck bows, lumbar to the head: spine, chest, upper chest, neck, head. */
  export const BOW: readonly AutoMovieHumanoidBone[] = [
    "spine",
    "chest",
    "upperChest",
    "neck",
    "head",
  ];

  /**
   * Bows a posture: each joint of `BOW` flexed by a share of the flexion its
   * range leaves.
   *
   * Use it to read or draw a bow of a stated depth; `prepareDepth` finds the share an
   * edge needs. A share of 0 returns the posture's own angles, 1 takes every
   * bowing joint to the end of its flexion range (the default humanoid
   * ranges); abduction and twist are kept. Pure. Refusals: none. Skill and
   * seed change nothing.
   *
   * Source: the joints' flexion ranges; no study fixes each joint's share of
   * a bow, so each takes the same share of what its range leaves.
   *
   * @param posture The posture.
   * @returns The reader, of the share of each joint's remaining flexion, 0 to
   *   1: the bowed posture.
   */
  export function prepareBowed(
    posture: IAutoMovieMotionHumanPosture,
  ): (share: number) => IAutoMovieMotionHumanPosture {
    return duckPrepareBowed(posture);
  }

  /**
   * Finds how much one posture must duck under an edge: the bow's share and
   * the hips' drop.
   *
   * Use it to size a duck before planning one (a phase's length, a check that
   * an edge is passable); `under` applies it over a window.
   *
   * Inputs: `posture`, the posture at the instant under the edge; `edge`, the
   * edge's world frame, its origin on the underside, its +Y pointing down out
   * of it (toward the head) and its +X along the edge; `margin`, the gap kept
   * between the head and the underside's plane, metres (pass the defaults key
   * `duck.margin` for the usual gap).
   *
   * Result: `share` 0 and `drop` 0 when the head already clears; the least
   * `share` that clears (to the share that moves the head 1 mm) with `drop`
   * 0 when the bow alone clears; else `share` 1 and the `drop` in metres the
   * hips must sink. Pure. Skill and seed change nothing.
   *
   * Source: the least bow by bisection on the crown's height below the edge's
   * plane, the crown being the highest point of the head's colliders along
   * the edge's up; the drop in closed form, since a drop lowers the crown one
   * for one. The deepest drop is the shank tilted by the crouching ankle's
   * dorsiflexion and the thigh tilted to the hip's flexion range.
   *
   * @param body The body.
   * @param props The posture and the margin.
   * @returns A reader of the required duck or a `reach` finding on `edge` where the full
   *   bow and the deepest crouch the legs allow with the heels flat leave the
   *   head above the margin, `feasible` the edge heights that pass: raise the
   *   edge to that height, or route the body beside it.
   */
  export function prepareDepth(
    body: IAutoMovieMotionHumanBody,
    props: Pick<IAutoMovieMotionHumanDuck.IDepth, "posture" | "margin">,
  ): ReturnType<typeof duckPrepareDepth> {
    return duckPrepareDepth(body, props);
  }

  /**
   * Ducks under an edge over a window, the head going down before the edge
   * arrives and coming up after it has passed.
   *
   * Inputs:
   *
   * - `edge`: the edge's frame target: its origin on the underside, its +Y
   *   pointing down from it, its +X along the edge.
   * - `from` and `to`: the instants the root starts under the edge and is
   *   clear on the far side.
   * - `margin`: the gap kept below the edge, metres; the defaults key
   *   `duck.margin` when absent.
   * - `lead`: seconds the duck grows before `from` and fades after `to`; the
   *   defaults key `duck.lead` when absent. The ramps stay inside the action,
   *   each at most half the widened window.
   *
   * The duck is keyed: it is fitted (`prepareDepth`) once at the end of the growing
   * ramp, on the edge read at that second, and once at the start of the
   * fading ramp, on the edge read then, each on the body the action is
   * entered with. Between the keys and on the ramps it moves on the
   * minimum-jerk curve between stops (Flash and Hogan 1985). The bow is added
   * to the trunk and the head beneath, so it rides whatever the body does
   * there. A drop places the root at the entry's place lowered by the drop,
   * and holds each foot on the ankle the entry stands it on, its knee fitted
   * once per key; so duck a body that travels under the edge by the bow, or
   * stop it under the edge before a drop.
   *
   * Result: an added joint track per bowing joint, and with a drop a root
   * track and both legs' limb tracks, each over the window widened by `lead`;
   * no event, contact or slot claim; the defaults it read (`duck.margin`,
   * `duck.lead`).
   *
   * @param context The occurrence's context.
   * @param props The phases, the edge, the window, the margin and the lead.
   * @returns The prepared part or the frame, clearance and leg findings at the fitted keys.
   */
  export function under<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanDuck.IUnder<Instant>,
  ): ReturnType<typeof duckUnder<Instant>> {
    return duckUnder<Instant>(context, props);
  }
}
