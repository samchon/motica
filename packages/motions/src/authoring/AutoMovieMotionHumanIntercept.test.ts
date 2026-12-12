import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeFrame,
  AutoMovieArchetypeSphericalBall,
} from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineAir,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCatchObject,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedHold,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanWork,
  IAutoMovieMotionPropHold,
  IAutoMovieMotionPropLaunch,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanDefaults,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanIntercept,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
} from "../index";
import {
  prepareReadPreparedVector,
} from "../internal/prepared-track-sampling/prepareReadPreparedVector";
import { stageCatch } from "../internal/prop-interception/stageCatch";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedCurve } from "../internal/test/motions/preparedCurve";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { stockCourtBall } from "../internal/test/motions/stockCourtBall";
import { variationBand } from "../internal/test/motions/variationBand";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { AutoMovieMotionHumanReach } from "./AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanVariation } from "./AutoMovieMotionHumanVariation";

/**
 * The give carries a hand's goal along the incoming velocity and back by the
 * damped oscillator within film refinement, never past the give's depth, and
 * reports where the momentum is spent.
 *
 * Scenarios:
 *
 * 1. A slow ball (0.3 m/s along -Z) gives at its own speed: at every second after
 *    the meeting the right arm's goal is moved by `v e^(-ζωt) sin(ω_d t) / ω_d`
 *    along -Z within film refinement, with the defaults' frequency and
 *    damping, and is untouched before the meeting.
 * 2. A fast ball (25 m/s) gives at the rate whose excursion just reaches
 *    `give.depth`, so the farthest goal lies exactly that far from the held
 *    place; reading the seconds in reverse order gives the same goals.
 * 3. `secured` falls where the excursion turns, `atan2(ω_d, ζω) / ω_d` after the
 *    meeting; the part reports the three give defaults with the meeting's own
 *    defaults and skill ranges; and its weight falls over the response's 2 %
 *    settling time, `ln(50) / ζω`.
 * 4. A give ending at the meeting is refused with `parameter` on `until`, and a
 *    hand with no goal at the meeting is refused with `parameter` on `sides[0]`
 *    when the act prepares.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the slow and fast balls, the depth bound, the turning point and both refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public give part's position curve and events on a posture whose arm holds a goal.
 * @evidence contracts/development/testing.md#independent-expectations The displacement and turning point are the underdamped oscillator's closed form with the frequency, damping and depth read from the defaults table; the depth bound follows from linearity in the initial rate.
 */
describe("intercept give", () => {
  /** The meeting second, since the action's start. */
  const CONTACT: number = 0.5;

  /** The goal the right hand holds at the meeting, world metres. */
  const HELD: IAutoMovieVector3 = { x: -0.2, y: 1.3, z: 0.45 };

  test("The give carries a hand's goal along the incoming velocity and back by the damped oscillator within film refinement, never past the give's depth, and reports where the momentum is spent", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const initial = motionActionContext(body, {});
    const hold = preparedMotion.part({
      tracks: [
        {
          type: "limb",
          limb: "rightArm",
          start: 0,
          end: 2,
          position: preparedCurve.held(HELD.x, HELD.y, HELD.z),
          rotation: preparedCurve.yaw(2, 0),
          swivel: preparedCurve.held(0),
          twist: preparedCurve.held(0),
        },
      ],
    });
    const context = AutoMovieMotionHumanAuthoring.over(initial, [hold]);
    const phases: IAutoMovieMotionHumanPhases<
      "reach" | "contact" | "start" | "end"
    > = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "reach", length: CONTACT, fixed: true },
        { name: "contact", length: 0.6, fixed: true },
      ],
    }));
    function number(
      key: "give.frequency" | "give.damping" | "give.depth",
    ): number {
      const value: IAutoMovieMotionHumanDefault.Value =
        AutoMovieMotionHumanDefaults.value(context, { key }).value;
      return typeof value === "number" ? value : NaN;
    }
    const w: number = 2 * Math.PI * number("give.frequency");
    const zeta: number = number("give.damping");
    const depth: number = number("give.depth");
    const wd: number = w * Math.sqrt(1 - zeta * zeta);
    const turn: number = Math.atan2(wd, zeta * w) / wd;
    function unit(t: number): number {
      return (Math.exp(-zeta * w * t) * Math.sin(wd * t)) / wd;
    }
    // What a solve read, which the give's part must carry on.
    const margin: IAutoMovieMotionHumanDefault.IUse =
      AutoMovieMotionHumanDefaults.value(context, { key: "reach.margin" }).use;
    const aim: IAutoMovieMotionHumanVariation.IUse = {
      key: "probe.aim",
      value: 0.4,
      source: { type: "provisional", missing: "a probe of the solve's report" },
    };
    function meeting(speed: number): IAutoMovieMotionHumanIntercept.IIntercept {
      return {
        time: CONTACT,
        point: HELD,
        side: "right",
        velocity: { x: 0, y: 0, z: -speed },
        reach: 0.4,
        width: 0.24,
        defaults: [margin],
        variations: [aim],
      };
    }
    function trajectory(part: IAutoMovieMotionHumanPreparedPart) {
      const track = part.tracks.find(
        (candidate) => candidate.type === "limb" && candidate.limb === "rightArm",
      );
      if (track?.type !== "limb") throw new Error("The give must move the held right arm");
      return {
        position: prepareReadPreparedVector(track.position),
        weight: track.weight,
      };
    }
    const seconds: readonly number[] = [
      0.3,
      ...Array.from({ length: 61 }, (_, i): number => CONTACT + i / 100),
    ];

    // 1. A slow ball gives at its own speed.
    const slow: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanIntercept.give(context, {
        phases,
        sides: ["right"],
        intercept: meeting(0.3),
      }));
    const slowGoal = trajectory(slow);
    assert.ok(seconds.every((s: number): boolean =>
        // The track's target before the influence weighs it.
        s <= CONTACT
          ? vclose(slowGoal.position(s), HELD, 0)
          : vclose(
              slowGoal.position(s),
              { ...HELD, z: HELD.z - 0.3 * unit(s - CONTACT) },
              AutoMovieEngineFilmTolerance.REFINEMENT,
            ),
      ), "a slow ball's give is the oscillator at the ball's speed");

    // 2. A fast ball gives no farther than the depth, in any read order.
    const fast: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanIntercept.give(context, {
        phases,
        sides: ["right"],
        intercept: meeting(25),
      }));
    const fastGoal = trajectory(fast);
    const cappedSpeed: number = depth / unit(turn);
    const forward: IAutoMovieVector3[] = seconds.map(
      (s: number): IAutoMovieVector3 => fastGoal.position(s),
    );
    const backward: IAutoMovieVector3[] = [...seconds]
      .reverse()
      .map((s: number): IAutoMovieVector3 => fastGoal.position(s))
      .reverse();
    assert.ok(nclose(
        AutoMovieEngineVector3.distance(fastGoal.position(CONTACT + turn), HELD),
        depth,
        1e-12,
      ) &&
        forward.every(
          (point: IAutoMovieVector3, i: number): boolean =>
            AutoMovieEngineVector3.distance(point, HELD) <= depth + 1e-12 &&
            vclose(
              point,
              {
                ...HELD,
                z: HELD.z - cappedSpeed * unit(Math.max(0, seconds[i]! - CONTACT)),
              },
              AutoMovieEngineFilmTolerance.REFINEMENT,
            ) &&
            vclose(point, backward[i]!, 0),
        ), "a fast ball's farthest give is the depth, the same in any read order");

    // 3. The turning point and the defaults report.
    const secured: IAutoMovieMotionEvent | undefined = fast.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === "secured",
    );
    assert.ok(secured !== undefined &&
        nclose(secured.time, CONTACT + turn, 1e-12) &&
        ["give.frequency", "give.damping", "give.depth", "reach.margin"].every(
          (key: string): boolean =>
            fast.defaults.some(
              (use: IAutoMovieMotionHumanDefault.IUse): boolean =>
                use.key === key,
            ),
        ) &&
        fast.variations?.length === 1 &&
        fast.variations[0] === aim, "`secured` is the excursion's turning point and the defaults are reported");

    // The weight falls over the 2 % settling time of the underdamped
    // response, ln(50) / ζω, shorter here than the 0.6 s window.
    assert.ok(nclose(
        phases.end - fastGoal.weight!.times.at(-2)!,
        Math.min(0.6, Math.log(50) / (zeta * w)),
        1e-12,
      ), "the give's weight falls over its settling time");

    // 4. Refusals.
    const late: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanIntercept.give(context, {
        phases,
        sides: ["right"],
        intercept: meeting(5),
        end: "reach",
      }),
    );
    const empty: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanIntercept.give(initial, {
        phases,
        sides: ["right"],
        intercept: meeting(0.3),
      }),
    );
    assert.deepEqual(
      [late.kind, late.axis, empty.kind, empty.axis],
      ["parameter", "until", "parameter", "sides[0]"],
      "a give ending at the meeting and a hand with no goal are refused",
    );
  });
});

/**
 * The intercept solve meets a ballistic ball where its path enters a hand's
 * reach in time, pins a stated second or refuses it, and reads the partner's
 * launch.
 *
 * The ball flies a closed-form parabola released at the action's start from 8 m
 * ahead, 0.25 m to one side and 1.3 m up, at 10 m/s toward the catcher, rising
 * so it is back at 1.3 m as it crosses the catcher's frontal plane.
 *
 * Scenarios:
 *
 * 1. The earliest meeting lies on the parabola at its second; the reach owner's
 *    measure at the defaults' margin keeps a slack of zero or more there (the
 *    water-polo defect's oracle); the second is no earlier than the skill-timed
 *    aim over the palm's travel; its velocity is the parabola's derivative and
 *    its width the ball's diameter; it reports the margin and the skill ranges
 *    it read. One bracketing step earlier the ball is out of reach or too far
 *    to reach by then.
 * 2. Solving again gives the same meeting, and the mirrored throw is met by the
 *    other hand at the same second.
 * 3. A meeting pinned at that second is returned as is; one pinned at 0.1 s, with
 *    the ball still 7 m away, is refused with `reach` on `at` and the feasible
 *    seconds containing the earliest meeting.
 * 4. A catcher standing 3 m off the path is refused with `reach` on `from`.
 * 5. A base carrying the catcher to the standing catcher's place allows
 *    the same pinned meeting with the same hand travel.
 * 6. An anchor whose action publishes no launch of the ball is refused with
 *    `participant` on `anchor`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the parabola, the reach and timing bounds, the pinned and refused seconds and the partner.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public intercept owner on a context whose ball reader is a closed-form flight, and checks the meeting with the reach and variation owners it composes.
 * @evidence contracts/development/testing.md#independent-expectations The path and its velocity are written from the parabola; the reach bound is the spec's oracle (the reach owner's slack at the meeting); the timing bound is Fitts's skill-timed aim; mirror and refusal cases follow from the geometry.
 */
describe("intercept solve", () => {
  /** Standard gravity, metres per second squared. */
  const G: number = 9.80665;

  /** The ball's radius, metres. */
  const RADIUS: number = 0.12;

  /** The ball's speed toward the catcher, metres per second. */
  const SPEED: number = 10;

  /** Seconds from the release to the catcher's frontal plane. */
  const ARRIVAL: number = 0.8;

  test("The intercept solve meets a ballistic ball where its path enters a hand's reach in time, pins a stated second or refuses it, and reads the partner's launch", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rise: number = (G * ARRIVAL) / 2;
    function path(side: number, seconds: number): IAutoMovieVector3 {
      return {
        x: side * 0.25,
        y: 1.3 + rise * seconds - (G * seconds * seconds) / 2,
        z: 8 - SPEED * seconds,
      };
    }
    function staged(
      side: number,
      at: IAutoMovieVector3,
    ): IAutoMovieMotionHumanActionContext<object> {
      const launch: IAutoMovieMotionPropLaunch = {
        prop: "ball",
        time: 0,
        point: path(side, 0),
        velocity: { x: 0, y: rise, z: -SPEED },
        sphere: { radius: RADIUS, centre: { x: 0, y: 0, z: 0 } },
      };
      function frame(seconds: number): IAutoMovieRigidTransform {
        return {
          position: path(side, Math.max(0, seconds)),
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        };
      }
      const reader: IAutoMovieMotionHumanPropReader = {
        prop: { subject: "ball", frame: frame(0), points: {} },
        frame,
        launchAt: (seconds: number): IAutoMovieMotionPropLaunch | undefined =>
          seconds >= 0 && seconds <= 1.5 ? launch : undefined,
        flightApproach: (
          seconds: number,
          before: number,
        ): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> => ({
          success: true,
          value: { launch, frame: frame(seconds), before: frame(before), sample: frame },
        }),
      };
      // The thrower's action publishes the one launch (`pass`); another action
      // publishes none (`silent`).
      function placed(
        launches: readonly IAutoMovieMotionPropLaunch[],
      ): IAutoMovieMotionHumanPlacedAction {
        return {
          subject: "b",
          name: "stand",
          family: "stand",
          params: {},
          motion: {
            ...preparedMotion.part(),
            end: 1,
            interrupts: {},
            launches: [...launches],
          },
          offset: 0,
          entryTime: 0,
          end: 1,
        };
      }
      const context: IAutoMovieMotionHumanActionContext<object> =
        motionActionContext(
          body,
          {},
          { at, actions: { pass: placed([launch]), silent: placed([]) } },
        );
      return { ...context, prop: (): IAutoMovieMotionHumanPropReader => reader };
    }
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const context: IAutoMovieMotionHumanActionContext<object> = staged(1, origin);
    const window: IAutoMovieMotionHumanIntercept.ISolve = {
      prop: "ball",
      anchor: "pass",
      start: 0,
      end: 1.2,
    };

    // 1. The earliest meeting against the parabola and the reach bounds.
    const met: IAutoMovieMotionHumanIntercept.IIntercept =
      requireMotionValue(AutoMovieMotionHumanIntercept.solve(context, window));
    // The reach owner's own measure at the defaults' margin: the slack the
    // meeting must keep (spec §5.5, defect 2: slack ≥ 0 or a refusal).
    const margin: IAutoMovieMotionGoal.IMargin = {
      type: "bend",
      least: Number(
        AutoMovieMotionHumanDefaults.value(context, { key: "reach.margin" })
          .value,
      ),
    };
    function measure(side: AutoMovieHumanSide) {
      return AutoMovieMotionHumanReach.prepareMeasurePoint(context, {
        limb: side === "left" ? "leftArm" : "rightArm",
        side,
        effector: { type: "hand", side, surface: "palm" },
        margin,
      });
    }
    const measures = { left: measure("left"), right: measure("right") };
    function measured(side: AutoMovieHumanSide, time: number): IAutoMovieMotionHumanReach.IMeasured {
      return requireMotionValue(measures[side](path(1, time)));
    }
    function meetable(side: AutoMovieHumanSide, seconds: number): boolean {
      const reading: IAutoMovieMotionHumanReach.IMeasured = measured(
        side,
        seconds,
      );
      const travel: number = Math.max(0, reading.travel - RADIUS);
      return (
        reading.slack + RADIUS >= 0 &&
        seconds >=
          requireMotionValue(AutoMovieMotionHumanVariation.accuracy(context, {
            distance: travel,
            target: 2 * RADIUS,
          })).duration
      );
    }
    assert.ok(vclose(met.point, path(1, met.time), 1e-9) &&
        measured(met.side, met.time).slack + RADIUS >= -1e-9 &&
        met.time + 1e-9 >=
          requireMotionValue(AutoMovieMotionHumanVariation.accuracy(context, {
            distance: met.reach,
            target: 2 * RADIUS,
          })).duration &&
        vclose(
          met.velocity,
          { x: 0, y: rise - G * met.time, z: -SPEED },
          1e-6,
        ) &&
        nclose(met.width, 2 * RADIUS, 1e-12) &&
        met.defaults.some(
          (use: IAutoMovieMotionHumanDefault.IUse): boolean =>
            use.key === "reach.margin",
        ) &&
        met.variations.length > 0 &&
        !meetable(met.side, met.time - 1 / 240), "the earliest meeting is on the path, within reach and in time");

    // 2. Determinism and the mirrored throw.
    const again: IAutoMovieMotionHumanIntercept.IIntercept =
      requireMotionValue(AutoMovieMotionHumanIntercept.solve(context, window));
    const mirrored: IAutoMovieMotionHumanIntercept.IIntercept =
      requireMotionValue(AutoMovieMotionHumanIntercept.solve(staged(-1, origin), window));
    assert.ok(again.time === met.time &&
        vclose(again.point, met.point, 0) &&
        mirrored.side !== met.side &&
        nclose(mirrored.time, met.time, 1e-5), "solving again gives the same meeting, mirrored by the other hand");

    // 3. A pinned meeting, and one pinned too early.
    const pinned: IAutoMovieMotionHumanIntercept.IIntercept =
      requireMotionValue(AutoMovieMotionHumanIntercept.solve(context, {
        ...window,
        time: met.time,
      }));
    assert.ok(pinned.time === met.time && pinned.side === met.side, "a reachable pinned second is kept");
    const earlyResult = AutoMovieMotionHumanIntercept.solve(context, { ...window, time: 0.1 });
    assert.equal(earlyResult.value, null);
    const early = readMotionFinding(earlyResult);
    assert.ok(early.kind === "reach" &&
        early.path === "at" &&
        early.location?.filmTime === 0.1 &&
        early.location.point !== undefined &&
        vclose(early.location.point, path(1, 0.1), 1e-9) &&
        early.feasible?.kind === "range" &&
        early.feasible.minimum !== null &&
        early.feasible.maximum !== null &&
        early.feasible.minimum <= met.time + 1 / 240 &&
        early.feasible.maximum >= met.time, "a pinned second with the ball far away is refused with its feasible span");

    // 4. A catcher off the path.
    const off = readMotionFinding(AutoMovieMotionHumanIntercept.solve(
      staged(1, { x: 3, y: 0, z: 0 }),
      window,
    ));
    assert.ok(off.kind === "reach" && off.path === "from", "a catcher 3 m off the path is refused on the window");

    const displaced = staged(1, { x: 3, y: 0, z: 0 });
    const time: number = met.time + 0.02;
    const standing = requireMotionValue(AutoMovieMotionHumanIntercept.solve(context, {
      ...window,
      time,
    }));
    const root = displaced.entry.posture.root;
    const heading = displaced.entry.pose.root!.rotation;
    const carried = requireMotionValue(AutoMovieMotionHumanIntercept.solve(displaced, {
      ...window,
      time,
      beneath: preparedMotion.part({
        tracks: [
          {
            type: "root",
            start: 0,
            end: window.end,
            position: {
              times: [0, time],
              width: 3,
              degree: 1,
              coefficients: [root.x, -3 / time, root.y, 0, root.z, 0],
            },
            rotation: {
              times: [0, time],
              width: 4,
              degree: 0,
              coefficients: [0, 0, 0],
              origins: [heading.x, heading.y, heading.z, heading.w],
            },
          },
        ],
      }),
    }));
    assert.ok(carried.time === standing.time &&
        carried.side === standing.side &&
        nclose(carried.reach, standing.reach, 1e-7), "the arriving base carries the shoulder and the travel reference");

    // 6. An anchor whose action publishes no launch of the ball.
    const partner = readMotionFinding(AutoMovieMotionHumanIntercept.solve(context, {
      ...window,
      anchor: "silent",
    }));
    assert.ok(partner.kind === "participant" && partner.path === "anchor", "a partner with no launch of the ball is refused");
  });
});

/**
 * Take a tennis ball in a rotated frame from the original spherical launch.
 *
 * A fixed closure at film second 2.8 joins flight to the right hand. The
 * contact is one radius along the receiving palm, with the ball's model-local
 * centre away from its origin. The world rotation and position both have to
 * agree at closure, even if a different origin and rotation put the same
 * sphere centre there. A millisecond timing error, an occupied hand, and a
 * flight whose grip frame changed give separate typed refusals.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the clock, the launch and displayed pose witness, and the adjacent refusal cases.
 * @evidence contracts/development/testing.md#behavioral-verification Calls solve and take through the public SDK, joins the part via Authoring and checks the displayed hand using the public evaluator and HandFrame.
 * @evidence contracts/development/testing.md#independent-expectations Uses a ballistic parabola and its analytic derivative, a sphere's radius against the palm and the closed-form turning time of an underdamped oscillator. Exact launch identity and a shifted origin with the same centre distinguish capture from centre-only placement.
 */
describe("intercept take", () => {
  type Instant = "approach" | "intercept" | "start" | "end";

  const OFFSET: number = 2;

  const RELEASE: number = 0.45;

  const CONTACT: number = 0.8;

  const TAIL: number = 0.6;

  const SPEED: number = 0.3;

  /** Match a refused take by its public fields. */
  function refusal(result: ReturnType<typeof AutoMovieMotionHumanIntercept.take>): readonly [IAutoMovieMotionError.Kind, string] {
    const finding: IAutoMovieMotionError = readMotionFinding(result);
    return [finding.kind, finding.axis];
  }

  test("Take a tennis ball in a rotated frame from the original spherical launch", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const initial: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { offset: OFFSET },
    );
    const hand: IAutoMovieMotionHumanHand.IFrame =
      AutoMovieMotionHumanHandFrame.prepareOfPose(
        body,
        "right",
        "grip",
        "flat",
      )(initial.entry.pose);
    const readPalm = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "palm",
      "flat",
    );
    const palm: IAutoMovieMotionHumanHand.IFrame = readPalm(initial.entry.pose);
    const ball = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "tennis",
    }));
    const shapes = ball.shapes();
    const shape = shapes[0];
    assert.ok(shape?.kind === "sphere");
    const site = ball.affordances.find(({ id }) => id === "grip");
    assert.ok(site);
    const local: IAutoMovieVector3 = shape.transform.position;
    const expected: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      AutoMovieEngineVector3.add(palm.point, { x: 0, y: 0.12, z: 0.06 }),
      hand.normal,
      shape.radius,
    );
    const facing: IAutoMovieQuaternion = AutoMovieArchetypeFrame.facing(
      expected,
      AutoMovieEngineVector3.scale(hand.normal, -1),
      hand.forward,
    ).rotation;
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(
        facing,
        AutoMovieEngineQuaternion.inverse(site.frame.rotation),
      ),
    );
    const centreOffset: IAutoMovieVector3 =
      AutoMovieEngineQuaternion.rotateVector(rotation, local);
    const closure: IAutoMovieRigidTransform = frame(OFFSET + CONTACT);
    function frame(t: number): IAutoMovieRigidTransform {
      const delta: number = t - (OFFSET + CONTACT);
      return {
        position: AutoMovieEngineVector3.subtract(
          AutoMovieEngineVector3.add(expected, {
            x: 0,
            y: -0.5 * AutoMovieEngineGravity.STANDARD * delta ** 2,
            z: -SPEED * delta,
          }),
          centreOffset,
        ),
        rotation,
      };
    }

    const launch: IAutoMovieMotionPropLaunch = {
      prop: "ball",
      time: RELEASE,
      point: frame(OFFSET + RELEASE).position,
      velocity: {
        x: 0,
        y: AutoMovieEngineGravity.STANDARD * (CONTACT - RELEASE),
        z: -SPEED,
      },
      rotation,
      sphere: { radius: shape.radius, centre: local },
    };
    function launchAt(t: number): IAutoMovieMotionPropLaunch | undefined {
      return t >= OFFSET + RELEASE ? launch : undefined;
    }
    const reader: IAutoMovieMotionHumanPropReader = {
      prop: {
        subject: "ball",
        frame: frame(OFFSET + RELEASE),
        points: {},
        shapes,
        affordances: ball.affordances,
        body: ball.body,
      },
      frame,
      launchAt,
      flightApproach(
        t: number,
        before: number,
      ): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> {
        return {
          success: true,
          value: launchAt(before) === undefined
            ? undefined
            : { launch, frame: frame(t), before: frame(before), sample: frame },
        };
      },
    };
    const actions: IAutoMovieMotionHumanPlacedAction = {
      subject: "thrower",
      name: "throwObject",
      family: "throwObject",
      params: {},
      motion: { ...preparedMotion.of([]), launches: [launch] },
      offset: OFFSET,
      entryTime: OFFSET,
      end: OFFSET + 1,
    };
    const work: IAutoMovieMotionHumanWork[] = [];
    const context: IAutoMovieMotionHumanActionContext = {
      ...initial,
      action: () => ({ success: true, value: actions }),
      prop: (): IAutoMovieMotionHumanPropReader => reader,
      work: (entry: IAutoMovieMotionHumanWork): void => {
        work.push(entry);
      },
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "intercept"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: CONTACT, fixed: true },
        { name: "intercept", length: TAIL, fixed: true },
      ],
    }));
    const meeting: IAutoMovieMotionHumanIntercept.IIntercept =
      requireMotionValue(AutoMovieMotionHumanIntercept.solve(context, {
        prop: "ball",
        anchor: "pass",
        sides: ["right"],
        start: RELEASE,
        end: CONTACT + 0.01,
        time: CONTACT,
      }));
    const props: IAutoMovieMotionHumanIntercept.ITake<Instant> = {
      phases,
      prop: "ball",
      start: "approach",
      time: "intercept",
      meeting,
    };
    assert.ok(vclose(meeting.point, expected, 1e-12));
    assert.ok(vclose(meeting.velocity, { x: 0, y: 0, z: -SPEED }, 1e-10));
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanIntercept.take(context, props));
    assert.equal(part.holds.length, 1);
    const hold = part.holds[0]!;
    assert.equal(hold.prop, "ball");
    assert.equal(hold.side, "right");
    assert.ok(nclose(hold.start, CONTACT / (CONTACT + TAIL), 1e-12));
    assert.ok(hold.fingers !== undefined && Object.keys(hold.fingers).length > 0);
    const caught = hold.caught;
    assert.ok(caught);
    assert.equal(caught.launch, launch);
    assert.equal(caught.handContactStart, OFFSET);
    assert.ok(caught.matches(closure));
    const twist: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90);
    const quarterTurn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      rotation,
      twist,
    );
    const reseated: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.subtract(
        expected,
        AutoMovieEngineQuaternion.rotateVector(quarterTurn, local),
      ),
      rotation: quarterTurn,
    };
    assert.ok(
      !caught.matches(reseated),
      "the same centre can hide a different prop frame",
    );
    assert.deepEqual(
      part.events.filter(({ name }) => name === "caught"),
      [{ name: "caught", time: CONTACT }],
    );
    const omega: number =
      2 * Math.PI *
      AutoMovieMotionHumanDefaults.number(context, { key: "give.frequency" }).value;
    const damping: number =
      AutoMovieMotionHumanDefaults.number(context, { key: "give.damping" }).value;
    const damped: number = omega * Math.sqrt(1 - damping * damping);
    const peak: number = CONTACT + Math.atan2(damped, damping * omega) / damped;
    const secured = part.events.find(({ name }) => name === "secured");
    assert.ok(secured !== undefined && nclose(secured.time, peak, 1e-12));

    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [part],
      }));
    assert.ok(work.some(({ kind }) => kind === "fit"));
    const completed: number = work.length;
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    function palmAt(t: number): IAutoMovieMotionHumanHand.IFrame {
      return readPalm(display(read(t, [], undefined, context.entry.posture)));
    }
    const closed: IAutoMovieMotionHumanHand.IFrame = palmAt(CONTACT);
    const gap: number =
      AutoMovieEngineVector3.distance(closed.point, expected) - shape.radius;
    assert.ok(
      gap >= -0.002 && gap <= AutoMovieEngineFilmTolerance.SITE,
      `palm gap ${gap} m`,
    );
    assert.ok(palmAt(peak).point.z < closed.point.z);
    assert.deepEqual(palmAt(CONTACT), closed);
    assert.equal(work.length, completed);

    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanIntercept.take(context, {
          ...props,
          meeting: { ...meeting, time: CONTACT + 0.001 },
        }),
      ),
      ["parameter", "at"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanIntercept.take(
          {
            ...context,
            entry: { ...context.entry, holds: { right: "another-ball" } },
          },
          props,
        ),
      ),
      ["channel", "sides[0]"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanIntercept.take(context, {
          ...props,
          sides: ["left", "right"],
        }),
      ),
      ["affordance", "prop"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanIntercept.take(
          { ...context, prop: () => ({ ...reader, frame: () => reseated }) },
          props,
        ),
      ),
      ["reach", "prop"],
    );
  });
});

/**
 * The staged two-hand catch reserves its ball at the observed interception.
 *
 * Scenarios:
 *
 * 1. A prepared drag-free flight from a 1.28 m centre crosses the receiver's
 *    reachable centre, 1.33 m high and 0.72 m ahead, 0.4 s after release. Both
 *    palms reserve that same launch at interception and share its capture,
 *    and the give lasts the give time the take drew (`catch.giveTime`).
 * 2. At the previous 48 Hz sample neither hand intersects the sphere. At
 *    interception both posed hands are tangent to the material ball.
 * 3. The authoring command publishes the same clock and both captured holds.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the flight, the two-hand reservation and the geometric contact it requires.
 * @evidence contracts/development/testing.md#behavioral-verification Plans one catch against a prepared ball flight and reads the two hold claims and the displayed hand colliders.
 * @evidence contracts/development/testing.md#independent-expectations The source releases at 0.4 s and arrives 0.4 s later by the gravity equation; the stock sphere's measured radius bounds each posed hand.
 */
describe("sport stock court receive", () => {
  function handSegment(
    segment: IAutoMovieMotionHumanColliders.ISegment,
    side: AutoMovieHumanSide,
  ): boolean {
    return (
      segment.bone.startsWith(side) &&
      (segment.bone === `${side}Hand` ||
        /Thumb|Index|Middle|Ring|Little/.test(segment.bone))
    );
  }

  test("The staged two-hand catch reserves its ball at the observed interception", async () => {
    const body = await humanFixtureBody("m-average");
    const ball = stockCourtBall();
    const intercept: number = 0.4;
    const catchParams: IAutoMovieMotionHumanCatchObject.IStageParams = {
      partner: "pass",
      ball: ball.subject,
      hands: "two",
      intercept,
    };
    const shape: IAutoMoviePhysicalShapeSphere = ball.shapes!.find(
      (
        candidate: IAutoMoviePhysicalShape,
      ): candidate is IAutoMoviePhysicalShapeSphere =>
        candidate.kind === "sphere",
    )!;
    const sphere: NonNullable<IAutoMovieMotionPropLaunch["sphere"]> = {
      centre: shape.transform.position,
      radius: shape.radius,
    };
    const origin: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      { x: 0, y: 1.28, z: 0.42 },
      sphere.centre,
    );
    const release: number = 0.4;
    const start: number = 0.29;
    const velocity: IAutoMovieVector3 = {
      x: 0,
      y: 0.05 / intercept + (AutoMovieEngineGravity.STANDARD * intercept) / 2,
      z: 0.72 / intercept,
    };
    const launch: IAutoMovieMotionPropLaunch = {
      prop: "ball",
      time: release,
      point: origin,
      velocity,
      sphere,
    };
    const projectile = AutoMovieEngineAir.prepareProjectile({
      origin,
      velocity,
      gravity: AutoMovieEngineGravity.DOWN,
    });
    function frame(seconds: number): IAutoMovieRigidTransform {
      return {
        position: projectile(Math.max(0, seconds - release)).position,
        rotation: ball.frame.rotation,
      };
    }
    const context =
      motionActionContext<IAutoMovieMotionHumanCatchObject.IStageParams>(
        body,
        catchParams,
        {
          subject: "receiver",
          at: { x: 0, y: 0, z: 1.57 },
          yaw: 180,
          offset: start,
          seed: "court-witness",
          props: [ball],
          actions: {
            pass: {
              subject: "passer",
              name: "ballSport",
              family: "ballSport",
              params: { kind: "chestPass" },
              offset: 0,
              entryTime: 0,
              end: 1,
              motion: {
                ...preparedMotion.part({ launches: [launch] }),
                end: 1,
                interrupts: {},
              },
            },
          },
        },
      );
    const staged: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCatchObject.IStageParams> = {
      ...context,
      prop: (name: string): IAutoMovieMotionHumanPropReader => ({
        ...context.prop(name),
        frame,
        flightApproach: (
          seconds: number,
          before: number,
        ): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> => ({
          success: true,
          value: { launch, frame: frame(seconds), before: frame(before), sample: frame },
        }),
      }),
    };
    const stagedPlan = stageCatch.plan(staged);
    assert.ok(stagedPlan.success);
    const plan: IAutoMovieMotionHumanCatchObject.IPlan = stagedPlan.value;
    function at(name: string): number {
      return (
        plan.events.find(
          (event: IAutoMovieMotionEvent): boolean => event.name === name,
        )!.time
      );
    }
    const contact: number = at("contact");
    const contactAt: number = start + contact;
    // The give lasts the receiver's own give time, drawn for this take.
    const giveTime: number | undefined = plan.variations?.find(
      ({ key }: IAutoMovieMotionHumanVariation.IUse): boolean =>
        key === "catch.giveTime",
    )?.value;
    assert.ok(giveTime !== undefined &&
        nclose(contactAt, 0.8, 1e-10) &&
        nclose(at("secured") - contact, giveTime, 1e-10), "the interception lands on the prepared flight and the give lasts the drawn give time");
    // The draw itself lies within the give's declared 0.11 s (novice) to
    // 0.17 s (elite) and its 20 to 6 % scatter at this receiver's timing skill.
    const [shortest, longest] = variationBand(staged.skill.axes.timing, 0.11, 0.17, [0.2, 0.06]);
    assert.ok(shortest <= giveTime! && giveTime! <= longest, `the drawn ${giveTime} s give lies within [${shortest}, ${longest}] s`);
    const holds: readonly IAutoMovieMotionPropHold[] = plan.holds ?? [];
    assert.deepEqual(holds.map(
        (hold: IAutoMovieMotionPropHold): AutoMovieHumanSide => hold.side,
      ), ["left", "right"], "one reservation per catching hand");
    assert.ok(holds.every(
        (hold: IAutoMovieMotionPropHold): boolean =>
          hold.prop === "ball" &&
          nclose(hold.start * plan.end, contact, 1e-10) &&
          hold.capture?.launch === launch &&
          hold.capture?.reception === "palms" &&
          hold.capture?.handContactStart === contactAt &&
          hold.capture.matches(frame(contactAt)),
      ), "both palms take the same launch at interception");

    const display = motionActionContext.prepareDisplay(body);
    const hands = (["left", "right"] as const).map((side) => ({
      side,
      colliders: body.colliders.segments
        .filter((segment) => handSegment(segment, side))
        .map((segment) => ({
          segment,
          distances: segment.shapes.map(
            AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance,
          ),
        })),
    }));
    for (const seconds of [contact - 1 / 48, contact]) {
      const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        frame(start + seconds).position,
        sphere.centre,
      );
      const { bones } = display(plan.posture(seconds));
      for (const { side, colliders } of hands) {
        let distance: number = Infinity;
        for (const { segment, distances } of colliders) {
          const index: number =
            AutoMovieEngineBoneIndex[segment.bone as IAutoMovieResolvedBone["bone"]];
          const bone: IAutoMovieResolvedBone = bones[index]!;
          const pose: IAutoMovieRigidTransform = {
            position: AutoMovieEngineVector3.add(
              bone.worldPosition,
              AutoMovieEngineQuaternion.rotateVector(
                bone.worldRotation,
                segment.offset,
              ),
            ),
            rotation: AutoMovieEngineQuaternion.multiply(
              bone.worldRotation,
              segment.rotation,
            ),
          };
          for (const place of distances)
            distance = Math.min(distance, place(pose)(centre, centre));
        }
        assert.ok(seconds === contact
            ? nclose(distance, sphere.radius, 1e-6)
            : distance >= sphere.radius - 1e-6, `${side} hand at ${seconds} s has ${distance - sphere.radius} m clearance for contact at ${contact} s`);
      }
    }

    const paired: IAutoMovieMotionHumanIntercept.IPreparedPaired =
      requireMotionValue(AutoMovieMotionHumanIntercept.preparePaired(staged, {
        partner: "pass",
        ball: "ball",
        intercept,
      }));
    const pairedContact: number = paired.phases.time("contact");
    assert.ok(nclose(start + pairedContact, release + intercept, 1e-10) &&
        nclose(paired.phases.time("secured") - pairedContact, giveTime, 1e-10), "the public command places contact and the turn of the give");
    assert.deepEqual(paired.part.holds.map(({ side }) => side), ["left", "right"], "the public part assigns both palms to the launch");
    assert.ok(paired.part.holds.every(
        (hold: IAutoMovieMotionHumanPreparedHold): boolean =>
          hold.prop === "ball" &&
          nclose(hold.start * paired.phases.end, pairedContact, 1e-10) &&
          hold.caught?.launch === launch &&
          hold.caught.reception === "palms" &&
          hold.caught.matches(frame(release + intercept)),
      ), "both prepared receipts start on the flight frame");
  });
});
