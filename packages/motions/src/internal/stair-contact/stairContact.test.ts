import assert from "node:assert/strict";
import { test, describe } from "vitest";
import type { IAutoMovieMotionHumanClimbStairsFlight, IAutoMovieMotionHumanContactWindow, IAutoMovieMotionHumanFoot, IAutoMovieVector3 } from "@automovie/interface";

import { admitStairCount } from "./admitStairCount";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { climbStairsPrintsSchedule } from "./climbStairsPrintsSchedule";
import { prepareClimbStairsFlightSurface } from "./prepareClimbStairsFlightSurface";

import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IClimbStairsToesFrame,
} from "./IClimbStairsToesFrame";
import type {
  IClimbStairsToesScope,
} from "./IClimbStairsToesScope";
import { climbStairsPlants } from "./climbStairsPlants";
import {
  prepareClimbStairsFlightFlight,
} from "./prepareClimbStairsFlightFlight";
import { prepareClimbStairsPelvis } from "./prepareClimbStairsPelvis";
import {
  prepareClimbStairsToes,
} from "./prepareClimbStairsToes";
import {
  preparePlaceClimbStairsToes,
} from "./preparePlaceClimbStairsToes";
import { type ICrutchStairsFlightClimb, crutchStairsFlightResolve } from "../mobility-aids/crutches/crutchStairsFlight";
import { HumanFootRotation } from "../foot-support/HumanFootRotation";
import type { IHumanFootOffsetBody } from "../foot-support/IHumanFootOffsetBody";
import { humanFootHeadingPitch } from "../foot-support/humanFootHeadingPitch";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { humanFixture } from "../test/human/fixtures/humanFixture";
import { nclose, vclose } from "@automovie/config";
import { assertDeepClose } from "../test/motions/assertDeepClose";
test("changes tread height at the nosing and holds the landing", () => {
  const flight: IAutoMovieMotionHumanClimbStairsFlight.IFlight = {
    frame: { origin: { x: 0, y: 0, z: 0 }, yaw: 0 },
    first: 0.5,
    count: 3,
    riser: 0.125,
    tread: 0.25,
    direction: "up",
  };
  const ascend = prepareClimbStairsFlightSurface(flight);
  const descend = prepareClimbStairsFlightSurface({ ...flight, direction: "down" });
  const positions: readonly number[] = [0.4375, 0.5, 0.6875, 0.75, 1, 2];
  assert.deepEqual(positions.map(ascend), [0, 0.125, 0.125, 0.25, 0.375, 0.375]);
  assert.deepEqual(positions.map(descend), [0, -0.125, -0.125, -0.25, -0.375, -0.375]);
});

test("places the trailing foot on the final tread for either stepping pattern", () => {
  assert.deepEqual(climbStairsPrintsSchedule("stepOverStep", 3, "right"), [
    { side: "right", level: 1 },
    { side: "left", level: 2 },
    { side: "right", level: 3 },
    { side: "left", level: 3 },
  ]);
  assert.deepEqual(climbStairsPrintsSchedule("stepByStep", 2, "left"), [
    { side: "left", level: 1 },
    { side: "right", level: 1 },
    { side: "left", level: 2 },
    { side: "right", level: 2 },
  ]);
});

/**
 * The stair solver's unit contract behind `AutoMovieMotionHumanStep.climb`:
 * its plants, pelvis, toes and flight.
 *
 * Its parts, each documented with its own scenarios:
 *
 * - `climb_stairs_pelvis`: `prepareClimbStairsPelvis` is a stair climb's root:
 * - `climb_stairs_plants`: `climbStairsPlants` plants each foot of a stair climb
 *   between its swings:
 * - `climb_stairs_toes`: `prepareClimbStairsToes` trajectories a stair climb's toe extension:
 * - `climb_stairs_flight`: The flight and crutch clock share the rounded count.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines stair pelvis, planted phases, toe articulation, hand rail and coordinated flight-scale timing.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the individual stair law helpers on a fixed flight, both limb plants, an authored rail and matching crutch and stair phase records.
 * @evidence contracts/development/testing.md#independent-expectations Fixed riser and tread coordinates supply pelvis and plant reference positions. Toe pivot keeps its ball, the rail samples match its given knots and the two clocks reach the same whole-tread count.
 */
describe("stair climb solver", () => {
  describe("prepareClimbStairsPelvis", () => {
    /** Rounding of a few minimum-jerk products, metres. */
    const ROUNDING: number = 1e-9;

    /**
     * `prepareClimbStairsPelvis` is a stair climb's root: its height rises by each
     * step's riser from the step's toe-off to its tread contact on the clock's
     * own progress, and its ground point travels from one stance root to the next
     * by a minimum-jerk share between the middles of neighbouring tread contacts,
     * the first from the start and the last to the end.
     *
     * Scenarios, two steps over 3 s from (0, 0.9, 0) through (0, 1.07, 0.3) to
     * (0, 1.24, 0.6), toe-offs at 0.2 and 1.2 s and tread contacts at 1 and 2 s:
     *
     * 1. At 0 s the root stands on the first stance, and from 2 s on at the last
     *    one's height, at 3 s on the last stance.
     * 2. Between the first tread contact and the second toe-off, at 1.1 s, the root
     *    has risen the first riser to 1.07 m.
     * 3. Its ground point is half way between the first two stances at 1 s, the
     *    middle of its span from 0.5 s, half way to the first tread contact, to
     *    1.5 s, half way between the two.
     */
    test("raises the root by each tread over the climb", () => {
      const stance: IAutoMovieVector3[] = [
        { x: 0, y: 0.9, z: 0 },
        { x: 0, y: 1.07, z: 0.3 },
        { x: 0, y: 1.24, z: 0.6 },
      ];
      const root: (seconds: number) => IAutoMovieVector3 = prepareClimbStairsPelvis(
        stance,
        [
          { start: 0.2, end: 1 },
          { start: 1.2, end: 2 },
        ],
        3,
      );
      assert.ok(vclose(root(0), stance[0]!, ROUNDING) &&
          vclose(root(3), stance[2]!, ROUNDING) &&
          Math.abs(root(2.2).y - 1.24) < ROUNDING, "the ends");
      assert.ok(Math.abs(root(1.1).y - 1.07) < ROUNDING, "the first riser");
      const half: IAutoMovieVector3 = root(1);
      assert.ok(Math.abs(half.x) < ROUNDING && Math.abs(half.z - 0.15) < ROUNDING, "half way along");
    });
  });

  describe("climbStairsPlants", () => {
    /**
     * `climbStairsPlants` plants each foot of a stair climb between its swings:
     * from the tread contact that brings it to a print to the next toe-off that
     * leaves it, on the floor at level 0 and on the flight above it, a flight on
     * a named prop bearing on that prop.
     *
     * Scenarios, a 2 s climb (toe-off 0.2 s, tread contact 1 s) whose right foot
     * steps from the floor to level 1 of a flight of 0.17 m risers rising from
     * 0.05 m, the left foot staying on the floor:
     *
     * 1. The left foot bears on the floor over the whole climb.
     * 2. The right foot bears on the floor until 0.1 of the climb, then from 0.5 on
     *    the flight at 0.05 + 0.17 = 0.22 m.
     * 3. On a prop named `deck` the right foot's second plant bears on it.
     */
    test("plants each foot between its swings", () => {
      const placement = {
        ankle: { x: 0, y: 0, z: 0 },
        rotation: HumanFootRotation(0, 0),
      };
      const prints: Parameters<typeof climbStairsPlants>[0] = {
        left: [{ print: { level: 0, placement } }],
        right: [
          { print: { level: 0, placement } },
          {
            print: { level: 1, placement },
            move: { side: "right", level: 1, start: 0.2, end: 1 },
          },
        ],
      };
      const fixed: IAutoMovieMotionHumanContactWindow[] = climbStairsPlants(
        prints,
        2,
        { floor: 0.05, riser: 0.17, sign: 1 },
      );
      assertDeepClose(fixed.map((w: IAutoMovieMotionHumanContactWindow): unknown[] => [
          w.part,
          w.start,
          w.end,
          w.support,
        ]), [
          ["leftFoot", 0, 1, { kind: "ground" }],
          ["rightFoot", 0, 0.1, { kind: "ground" }],
          ["rightFoot", 0.5, 1, { kind: "ground", height: 0.05 + 0.17 }],
        ], "the plants");
      const carried: IAutoMovieMotionHumanContactWindow[] = climbStairsPlants(
        prints,
        2,
        { floor: 0.05, riser: 0.17, sign: 1, on: "deck" },
      );
      assert.deepStrictEqual(carried[2]!.support, {
        kind: "prop",
        subject: "deck",
      }, "on a prop");
    });
  });

  describe("prepareClimbStairsToes", () => {
    /** Rounding of a pivot and its read-back, metres and degrees. */
    const ROUNDING: number = 1e-9;

    /**
     * `prepareClimbStairsToes` trajectories a stair climb's toe extension: the rocker's
     * heel-rise search runs at knots AutoKnots places, each foot's trajectory split
     * at its own toe-offs and tread contacts; `place` pivots a scheduled foot
     * about its ball by the extension.
     *
     * Scenarios:
     *
     * 1. `place` with no extension keeps the scheduled foot; with 25 degrees it
     *    pitches the foot 25 degrees heel-up about its ball, which keeps its
     *    place.
     * 2. A one-step climb of 2 s (toe-off 0.2 s, tread contact 1 s), the right foot
     *    stepping, with a rocker whose extension is the hip's height in degrees
     *    and a frame whose hips stand at `10 t` for the right foot and `5 t` for
     *    the left: each trajectory passes the exact extension at every second the
     *    rocker read, the climb's two ends among them, and the right foot's
     *    trajectory also at its toe-off and tread contact, 0.2 and 1 s, where it is
     *    split.
     */
    test("passes the rocker's exact toe extension at every read second", async () => {
      const { surfaces } = await humanFixture("m-average");
      const rest: IAutoMovieVector3[] = [];
      rest[AutoMovieEngineBoneIndex.leftFoot] = { x: 0.09, y: 0.08, z: 0 };
      rest[AutoMovieEngineBoneIndex.leftToes] = { x: 0.09, y: 0.02, z: 0.13 };
      const body: IHumanFootOffsetBody = { rest, surfaces };

      // 1. The placement.
      const scheduled: IAutoMovieMotionHumanFoot.IPlacement = {
        ankle: { x: 0.1, y: 0.25, z: 0.4 },
        rotation: HumanFootRotation(0, 0),
      };
      const place = preparePlaceClimbStairsToes(body, "left");
      const raised = place(scheduled, 25);
      assert.ok(place(scheduled, 0) === scheduled, "no extension");
      assert.ok(nclose(humanFootHeadingPitch(raised.rotation).pitch, -25, ROUNDING) &&
          vclose(
            prepareHumanFootPoint(body, "left", "mtp")()(raised),
            prepareHumanFootPoint(body, "left", "mtp")()(scheduled),
            ROUNDING,
          ), "about the ball");

      // 2. The trajectory.
      function at(y: number): IAutoMovieVector3 {
        return { x: 0, y, z: 0 };
      }
      const reads: number[] = [];
      const rock = (hip: IAutoMovieVector3) => ({
        placement: scheduled,
        flexion: hip.y,
      });
      const rocker: IClimbStairsToesScope["rockers"]["left"] = {
        prints: [rock],
        swinging: () => rock,
      };
      const toes: ReturnType<typeof prepareClimbStairsToes> = prepareClimbStairsToes(
        {
          end: 2,
          breaks: { left: [], right: [0.2, 1] },
          frameAt: (seconds: number): IClimbStairsToesFrame => {
            reads.push(seconds);
            return {
              feet: {
                left: { placement: scheduled, print: 0 },
                right: { placement: scheduled, print: 0 },
              },
              hips: { left: at(5 * seconds), right: at(10 * seconds) },
            };
          },
          rightLoad: (): number => 0.5,
          rockers: { left: rocker, right: rocker },
        },
      );
      assert.ok([0, 0.2, 1, 2].every((t: number): boolean =>
          reads.some((r: number): boolean => nclose(r, t, ROUNDING)),
        ) &&
          [0, 0.2, 1, 2].every((t: number): boolean =>
            nclose(toes.right(t)[0]!, 10 * t, ROUNDING),
          ) &&
          [0, 2].every((t: number): boolean =>
            nclose(toes.left(t)[0]!, 5 * t, ROUNDING),
          ), "exact at the knots");
    });
  });

  describe("climbStairsFlight", () => {
    /** The first nosing's distance ahead of the toes, metres (`stairs.start`). */
    const START: number = 0.05;

    /**
     * A flight's last tread and the crutches' last move use the same count.
     *
     * Scenarios:
     *
     * 1. An authored 2.5 treads rounds to three, so 1/8 m risers put the last tread
     *    at 3/8 m. Three two-second moves end at 6.5 s after the opening
     *    half-second.
     * 2. The half-tread rounding boundary and a one-tread control each finish at 1/8
     *    m and complete their only move at 2.5 s.
     */
    test("shares the rounded tread count between the flight and the crutches", async () => {
      const { surfaces } = await humanFixture("m-average");
      const left: IAutoMovieVector3 = { x: 0.125, y: 0, z: 0 };
      const right: IAutoMovieVector3 = { x: -0.125, y: 0, z: 0 };
      const rest: IAutoMovieVector3[] = [];
      rest[AutoMovieEngineBoneIndex.leftFoot] = left;
      rest[AutoMovieEngineBoneIndex.rightFoot] = right;
      rest[AutoMovieEngineBoneIndex.leftToes] = { ...left, z: 0.125 };
      rest[AutoMovieEngineBoneIndex.rightToes] = { ...right, z: 0.125 };
      const body: Parameters<typeof prepareClimbStairsFlightFlight>[0] = {
        surfaces,
        rest,
        measure: { hipHeight: 0.75, footLength: 0.25 },
      };
      const posture: Parameters<ReturnType<typeof prepareClimbStairsFlightFlight>>[0] = {
        yaw: 0,
        limbs: {
          leftLeg: { point: left, bend: left },
          rightLeg: { point: right, bend: right },
        },
      };
      const cases: readonly (readonly [number, number, number, number])[] = [
        [2.5, 3, 0.375, 6.5],
        [0.5, 1, 0.125, 2.5],
        [1, 1, 0.125, 2.5],
      ];
      for (const [count, treads, height, end] of cases) {
        const stairs: IAutoMovieMotionHumanClimbStairsFlight.IStairs = {
          count,
          riser: 0.125,
          tread: 0.25,
        };
        const flight: IAutoMovieMotionHumanClimbStairsFlight.IFlight =
          requireMotionValue(prepareClimbStairsFlightFlight(body)(
            posture, stairs, START, requireMotionValue(admitStairCount(stairs.count)),
          ));
        const crutches: ICrutchStairsFlightClimb = crutchStairsFlightResolve(
          { ...stairs, left: "left", right: "right", duration: 2 },
          body.measure.hipHeight,
          body.measure.footLength,
        );
        assert.ok(flight.count === treads &&
            prepareClimbStairsFlightSurface(flight)(flight.first + 1) === height &&
            crutches.moves.length === treads &&
            crutches.moves.at(-1)?.end === end, `both readers finish after ${treads} whole treads`);
      }
    });
  });
});
