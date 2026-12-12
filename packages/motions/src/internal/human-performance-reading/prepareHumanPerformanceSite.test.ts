import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanObject,
} from "../../index";
import {
  prepareHumanPerformanceSite,
} from "./prepareHumanPerformanceSite";
import { prepareHumanPropSite } from "../object-articulation/prepareHumanPropSite";
import { drivenDoorState } from "../test/motions/drivenDoorState";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { testAffordance } from "../test/motions/testAffordance";
import { preparedCurve } from "../test/motions/preparedCurve";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

/**
 * How far a site may stand from its closed form: a quarter turn of a metre, far
 * above its rounding.
 */
const SITE: number = 1e-12;

/** A point. */
function P(x: number, y: number, z: number): IAutoMovieVector3 {
  return { x, y, z };
}

/** A quarter turn about `+Z`, taking `+Y` to `-X`. */
const ROLL: IAutoMovieQuaternion = {
  x: 0,
  y: 0,
  z: Math.SQRT1_2,
  w: Math.SQRT1_2,
};

/** A vector turned. */
function turn(
  q: IAutoMovieQuaternion,
  v: IAutoMovieVector3,
): IAutoMovieVector3 {
  const tx: number = 2 * (q.y * v.z - q.z * v.y);
  const ty: number = 2 * (q.z * v.x - q.x * v.z);
  const tz: number = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

/** Whether two points agree within the site bound. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
  return (
    Math.abs(a.x - b.x) <= SITE &&
    Math.abs(a.y - b.y) <= SITE &&
    Math.abs(a.z - b.z) <= SITE
  );
}

/** Match a missing site without treating its fallback as a frame. */
function refused(result: ReturnType<ReturnType<typeof prepareHumanPerformanceSite>>, axis: string): boolean {
  const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  return result.value === null && finding.axis === axis && finding.kind === "affordance";
}

/**
 * A prepared site reader places a prop's named point in the world at a second:
 * where the prop itself places a part it moves, else the prop's displayed frame
 * composed with the point's frame on the posed or resting prop.
 *
 * Scenarios:
 *
 * 1. A crate turned 90 degrees about `+Y` at the origin has a tag at (1, 0, 0)
 *    rolled a quarter about `+Z`. The site is at (0, 0, -1). Applying the tag's
 *    local roll and then the crate's yaw takes `+Y` to `+Z`.
 * 2. A cart whose contacts the cart itself places reads the placed point and its
 *    turn.
 * 3. A door whose hinge an action drives to 10 degrees by 2 s has its handle at
 *    (10, 1, 0): the posed point, not the rest one.
 * 4. An unknown prop is refused on `support`, an unknown point on `point`.
 * 5. A staged prop frame places the ordinary named point on that frame. A point
 *    the prop explicitly positions in world space keeps its own frame.
 * 6. A prepared offset uses the declared site's frame. An exact authored name
 *    with that syntax takes precedence, and an offset without a site refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names rigid frame composition, an object's explicit moving point, an articulated point, unknown site refusals, and a caller-supplied frame.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the prepared site readers on crate, cart and door fixtures with authored rotations, points and drive. Checks declared and offset sites, including one authored with an exact offset-shaped name, and distinct typed refusals.
 * @evidence contracts/development/testing.md#independent-expectations A +Y quarter turn sends crate-local +X to world -Z. The tag's local +Z roll sends +Y to -X, which crate yaw sends to +Z. A tag-local +Y offset therefore cancels the tag's world -Z placement, while a world +Y offset keeps that placement. The cart callback yields (6, 0.3, 0) at 1 s.
 */
describe("prepareHumanPerformanceSite", () => {
  test("places a site within a quarter turn of a metre of its closed form", async () => {
    const explicit: string = "tag@1,0,0:0,0,0,1:world";
    const crate: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "crate",
      {
        affordances: [
          testAffordance("tag", "handle", P(1, 0, 0), ROLL),
          testAffordance(explicit, "handle", P(0, 2, 0)),
        ],
      },
      { type: "floor", at: P(0, 0, 0), yaw: 90 },
    );
    const cart: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "cart",
      { affordances: [testAffordance("pedal", "pedal", P(0, 0.3, 0))] },
      { type: "floor", at: P(5, 0, 0), yaw: 0 },
      undefined,
      () => (seconds: number) => ({
        translation: P(5 + seconds, 0.3, 0),
        rotation: ROLL,
        scale: P(1, 1, 1),
      }),
    );
    const { state } = await standingPerformanceState([crate, cart]);

    // 1. A turned point on a turned prop.
    const tag: IAutoMovieRigidTransform =
      requireMotionValue(prepareHumanPerformanceSite(state, "crate", "tag")(0.5));
    assert.ok(near(tag.position, P(0, 0, -1)) &&
        near(turn(tag.rotation, P(0, 1, 0)), P(0, 0, 1)), "the prop's frame then the point's");

    // 2. A placed part.
    const pedal: IAutoMovieRigidTransform =
      requireMotionValue(prepareHumanPerformanceSite(state, "cart", "pedal")(1));
    assert.ok(near(pedal.position, P(6, 0.3, 0)) &&
        near(turn(pedal.rotation, P(0, 1, 0)), P(-1, 0, 0)), "a part the prop places");

    // 3. A posed point.
    const { self } = await drivenDoorState([
      {
        start: 1,
        end: 3,
        duration: 2,
        drives: [
          {
            prop: "door",
            articulation: "hinge",
            travel: preparedCurve.line(2, [0], [20]),
          },
        ],
      },
    ]);
    assert.ok(near(
        requireMotionValue(prepareHumanPerformanceSite(self, "door", "pull")(2)).position,
        P(10, 1, 0),
      ), "a posed point");

    // 4. Refusals.
    assert.ok(refused(
        prepareHumanPerformanceSite(state, "ghost", "tag")(0),
        "support",
      ) &&
        refused(
          prepareHumanPerformanceSite(state, "crate", "lid")(0),
          "point",
        ), "unknown props and points");

    // 5. A named point shares the displayed prop frame of its caller.
    function onBase(seconds: number): IAutoMovieRigidTransform {
      return {
        position: P(4, 2, seconds),
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      };
    }
    const [crateState, cartState] = state.props;
    const carried: IAutoMovieRigidTransform =
      requireMotionValue(prepareHumanPropSite(crateState!, onBase, "tag")(0.5));
    assert.ok(near(carried.position, P(5, 2, 0.5)) &&
        near(turn(carried.rotation, P(0, 1, 0)), P(-1, 0, 0)) &&
        near(
          requireMotionValue(prepareHumanPropSite(cartState!, onBase, "pedal")(1)).position,
          pedal.position,
        ), "the caller's frame carries a resting point and a world point stays placed");

    const world: IAutoMovieRigidTransform =
      requireMotionValue(prepareHumanPerformanceSite(state, "crate", "tag@0,1,0:0,0,0,1:world")(0.5));
    const local: IAutoMovieRigidTransform =
      requireMotionValue(prepareHumanPerformanceSite(state, "crate", "tag@0,1,0:0,0,0,1:of")(0.5));
    assert.ok(near(world.position, P(0, 1, -1)) && near(local.position, P(0, 0, 0)) &&
        near(turn(local.rotation, P(0, 1, 0)), P(0, 0, 1)), "a staged material point composes on its exact declared site");
    assert.ok(near(
        requireMotionValue(prepareHumanPerformanceSite(state, "crate", explicit)(0.5)).position,
        P(0, 2, 0),
      ), "an explicit point wins over an offset-shaped id");
    assert.ok(refused(prepareHumanPerformanceSite(state, "crate", "missing@0,1,0:0,0,0,1:world")(0), "point") &&
        refused(prepareHumanPerformanceSite(state, "crate", "tag@00,1,0:0,0,0,1:world")(0), "point"), "an unresolved or malformed staged site refuses on point");
  });
});
