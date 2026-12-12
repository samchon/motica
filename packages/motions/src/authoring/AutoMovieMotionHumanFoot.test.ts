import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeUprightPiano } from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanLimits,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import {
  humanFootHeadingPitch,
} from "../internal/foot-support/humanFootHeadingPitch";
import {
  prepareHumanFootOffset,
} from "../internal/jump/prepareHumanFootOffset";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/**
 * `AutoMovieMotionHumanFoot` places a foot as a contact-stage modifier on its
 * leg: `plant` sets the bearing socket on a surface frame, `rock` raises the
 * heel over the ball (or the toes over the heel) and sets it flat again, and
 * `pivot` turns the planted foot about its ball or heel and holds the turn.
 *
 * On a trained m-average performer standing at the origin facing +Z, the act
 * entered on its standing base, with phases `lead` 0.3 s, `on` 1.2 s and `off`
 * 0.3 s, every window `[on, off]`:
 *
 * Scenarios:
 *
 * 1. `plant` on a world frame 12 cm ahead of and 8 cm above the left sole,
 *    turned 10°: at the window's middle the bearing socket (ankle plus the
 *    goal's rotation applied to the sole offset) lies on the frame's origin
 *    and the goal's rotation is the frame's; before `on` the leg is the
 *    base's, exactly; the right leg is the base's at every sample (channel
 *    isolation); the part's only contact is the left foot's `plant` on the
 *    ground over exactly `[on, off]` as shares.
 * 2. Mirror: a right plant on the frame mirrored across the sagittal plane
 *    puts the right ankle at the left ankle mirrored (x negated).
 * 3. `plant` refuses a target the straight leg cannot reach with `reach`
 *    (axis `target`), feasible up to the leg's rest length from hip to ankle.
 * 4. `rock` on the ball by 20°: the ankle is the base's at `on` and at `off`;
 *    at the window's middle (the default peak) the foot's pitch is 20° below
 *    the base's and its heading unchanged, while the ball socket keeps its
 *    floor point from `on`. On the heel by 10°, the pitch rises 10° and the
 *    heel socket keeps its point.
 * 5. `rock` refuses an angle beyond the ankle's plantar flexion (ball) or
 *    dorsiflexion (heel) with `parameter` (axis `angle`) and that range as
 *    the feasible maximum; the angle exactly at the range is accepted. It
 *    refuses an `until` before its `peak` (axis `until`).
 * 6. `pivot` on the ball by 30°: the heading turns outward by 30° at `off`
 *    (+ for the left foot, − for the right), by 15° at the window's middle
 *    (minimum-jerk progress is 1/2 there), and holds 30° to the act's end;
 *    the ball socket keeps its point from `on`.
 * 7. `pivot` refuses a yaw outside the hip's twist range with `parameter`
 *    (axis `yaw`) and that range feasible; the yaw at the range's maximum is
 *    accepted.
 * 8. Sample order: the plant gives identical samples read forward and
 *    backward.
 * 9. A rock over a pivot replaces its heading during the rock, and the
 *    ball remains fixed.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the placements, the sockets, the windows, the mirror, the refusals and sample order.
 * @evidence contracts/development/testing.md#behavioral-verification Composes each Foot part over the entered base through the public act and reads the act's leg goals, contacts and refusals.
 * @evidence contracts/development/testing.md#independent-expectations Each expectation is the target frame, the base's own leg goal turned by the requested angle about the held socket, or the joint range from the public Limits owner.
 */
describe("foot", () => {
  /**
   * Compose an act of parts over the entered base.
   *
   * @param context The occurrence's context.
   * @param phases The act's phases.
   * @param parts The parts.
   * @returns The act's plan.
   */
  function act(
    context: IAutoMovieMotionHumanActionContext,
    phases: Parameters<typeof AutoMovieMotionHumanBase.entered>[1]["phases"],
    parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[],
  ): ReadPosture {
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts,
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, motion);
    return (time) => read(time, [], undefined, context.entry.posture);
  }

  type ReadPosture = (time: number) => IAutoMovieMotionHumanPosture;

  interface FootFrame {
    point: IAutoMovieVector3;
    rotation: IAutoMovieQuaternion;
  }

  /**
   * A world frame target.
   *
   * @param position The origin, metres.
   * @param rotation The rotation.
   * @returns The frame target.
   */
  function world(
    position: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
  ): IAutoMovieMotionFrameTarget {
    return { type: "world", transform: { position, rotation } };
  }

  /**
   * A turn about +Y.
   *
   * @param degrees Degrees, positive toward +X from +Z.
   * @returns The rotation.
   */
  function yawTurn(degrees: number): IAutoMovieQuaternion {
    const half: number = (degrees * Math.PI) / 360;
    return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
  }

  test("`AutoMovieMotionHumanFoot` places a foot as a contact-stage modifier on its leg: `plant` sets the bearing socket on a surface frame, `rock` raises the heel over the ball (or the toes over the heel) and sets it flat again, and `pivot` turns the planted foot about its ball or heel and holds the turn", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "on" | "off"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lead", length: 0.3, still: true, event: false },
        { name: "on", length: 1.2, still: true },
        { name: "off", length: 0.3, still: true },
      ],
    }));
    const on: number = phases.time("on");
    const off: number = phases.time("off");
    const middle: number = (on + off) / 2;
    const end: number = phases.end;
    const finalHold = end - (end - off) / 2;
    const base: ReadPosture = act(context, phases, []);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    const leg = (
      plan: ReadPosture,
      side: AutoMovieHumanSide,
      seconds: number,
    ): FootFrame => {
      const foot = feet.map(
        display(plan(seconds)),
      )[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
      return { point: foot.worldPosition, rotation: foot.worldRotation };
    };
    const offsetsFor = (side: AutoMovieHumanSide) => ({
      ball: prepareHumanFootOffset(body, side, "ball")(),
      heel: prepareHumanFootOffset(body, side, "heel")(),
      sole: prepareHumanFootOffset(body, side, "sole")(),
    });
    const offsets = { left: offsetsFor("left"), right: offsetsFor("right") };
    const socket = (
      goal: FootFrame,
      side: AutoMovieHumanSide,
      point: "ball" | "heel" | "sole",
    ): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(
        goal.point,
        AutoMovieEngineQuaternion.rotateVector(
          goal.rotation!,
          offsets[side][point],
        ),
      );
    const samples: number[] = [];
    for (let t: number = 0; t <= end + 1e-12; t += 0.1) samples.push(t);

    // 1: plant on a world frame.
    const sole: IAutoMovieVector3 = socket(leg(base, "left", 0), "left", "sole");
    const turn: IAutoMovieQuaternion = yawTurn(10);
    const placed: IAutoMovieVector3 = {
      x: sole.x,
      y: sole.y + 0.08,
      z: sole.z + 0.12,
    };
    const plantProps = {
      phases,
      side: "left" as const,
      target: world(placed, turn),
      start: "on" as const,
      end: "off" as const,
    };
    const plantPart: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanFoot.plant(context, plantProps));
    const planted: ReadPosture = act(context, phases, [plantPart]);
    const held: FootFrame = leg(planted, "left", middle);
    assert.ok(vclose(socket(held, "left", "sole"), placed, 1e-9), "the planted sole bears on the frame's origin");
    assert.ok(qclose(held.rotation!, turn, 1e-9), "the planted foot takes the frame's rotation");
    assert.ok(samples
        .filter((t) => t < on)
        .every(
          (t) =>
            JSON.stringify(leg(planted, "left", t)) ===
            JSON.stringify(leg(base, "left", t)),
        ), "before the window the left leg is the base's");
    assert.ok(samples.every(
        (t) =>
          JSON.stringify(leg(planted, "right", t)) ===
          JSON.stringify(leg(base, "right", t)),
      ), "the right leg is never touched");
    assert.ok(plantPart.contacts?.length === 1 &&
        plantPart.contacts[0]!.part === "leftFoot" &&
        plantPart.contacts[0]!.kind === "plant" &&
        plantPart.contacts[0]!.support.kind === "ground" &&
        plantPart.contacts[0]!.start === on / end &&
        plantPart.contacts[0]!.end === off / end, "the part's contact is the left plant on the ground over the window");

    // 2: mirror.
    const mirrored: ReadPosture = act(context, phases, [
      AutoMovieMotionHumanFoot.plant(context, {
        ...plantProps,
        side: "right",
        target: world({ ...placed, x: -placed.x }, yawTurn(-10)),
      }),
    ]);
    const right: IAutoMovieVector3 = leg(mirrored, "right", middle).point;
    assert.ok(vclose(right, { ...held.point, x: -held.point.x }, 1e-6), "a mirrored right plant mirrors the left ankle");

    // 3: an unreachable plant.
    const legLength: number = AutoMovieEngineVector3.distance(
      body.rest[AutoMovieEngineBoneIndex.leftUpperLeg]!,
      body.rest[AutoMovieEngineBoneIndex.leftFoot]!,
    );
    const far: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanFoot.plant(context, {
        ...plantProps,
        target: world({ x: sole.x, y: 0, z: sole.z + 2 }, turn),
      }),
    );
    assert.ok(far.kind === "reach" &&
        far.axis === "target" &&
        far.feasible?.kind === "range" &&
        far.feasible.maximum === legLength, "an unreachable plant is refused by reach on target");

    // 4: rock on the ball and on the heel.
    for (const [point, angle, sign] of [
      ["ball", 20, -1],
      ["heel", 10, 1],
    ] as const) {
      const rocked: ReadPosture = act(context, phases, [
        requireMotionValue(AutoMovieMotionHumanFoot.rock(context, {
          phases,
          side: "left",
          point,
          angle,
          start: "on",
          end: "off",
        })),
      ]);
      const start: FootFrame = leg(base, "left", on);
      const before = humanFootHeadingPitch(start.rotation!);
      const peak: FootFrame = leg(rocked, "left", middle);
      const after = humanFootHeadingPitch(peak.rotation!);
      assert.ok(vclose(leg(rocked, "left", on).point, start.point, 1e-9) &&
          vclose(
            leg(rocked, "left", off).point,
            leg(base, "left", off).point,
            1e-9,
          ), `a ${point} rock is flat at its window's ends`);
      assert.ok(nclose(after.pitch, before.pitch + sign * angle, 1e-6) &&
          nclose(after.heading, before.heading, 1e-6), `a ${point} rock turns the pitch by its angle at the peak`);
      assert.ok(vclose(socket(peak, "left", point), socket(start, "left", point), 1e-9), `a ${point} rock keeps its socket's floor point`);
    }

    // 5: rock refusals and the boundary.
    const ankle = AutoMovieMotionHumanLimits.of(context).joints.leftFoot!.flexion;
    function rockBy(point: "ball" | "heel", angle: number): ReturnType<typeof AutoMovieMotionHumanFoot.rock> {
      return AutoMovieMotionHumanFoot.rock(context, {
        phases,
        side: "left",
        point,
        angle,
        start: "on",
        end: "off",
      });
    }
    for (const [point, room] of [
      ["ball", -ankle.minimum],
      ["heel", ankle.maximum],
    ] as const) {
      const beyond: IAutoMovieMotionError = readMotionFinding(rockBy(point, room + 1e-6));
      assert.ok(beyond.kind === "parameter" &&
          beyond.axis === "angle" &&
          beyond.feasible?.kind === "range" &&
          beyond.feasible.maximum === room, `a ${point} rock beyond the ankle's range is refused on angle`);
      assert.ok(rockBy(point, room).success, `a ${point} rock exactly at the ankle's range is accepted`);
    }
    const disordered: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanFoot.rock(context, {
          phases,
          side: "left",
          point: "ball",
          angle: 10,
          start: "lead",
          peak: "off",
          holdEnd: "on",
          end: "end",
        }));
    assert.ok(disordered.kind === "parameter" && disordered.axis === "until", "an until before the peak is refused on until");

    // 6: pivot on the ball, mirrored by side.
    for (const [side, outward] of [
      ["left", 1],
      ["right", -1],
    ] as const) {
      const pivoted: ReadPosture = act(context, phases, [
        AutoMovieMotionHumanFoot.pivot(context, {
          phases,
          side,
          point: "ball",
          yaw: 30,
          start: "on",
          end: "off",
        }),
      ]);
      const start: FootFrame = leg(base, side, on);
      const heading0: number = humanFootHeadingPitch(start.rotation!).heading;
      const heading = (t: number): number =>
        humanFootHeadingPitch(leg(pivoted, side, t).rotation!).heading;
      assert.ok(nclose(heading(off), heading0 + outward * 30, 1e-6) &&
          nclose(heading(finalHold), heading0 + outward * 30, 1e-6) &&
          nclose(heading(middle), heading0 + outward * 15, 1e-6), `a ${side} pivot turns outward by its yaw and holds it`);
      assert.ok(vclose(
          socket(leg(pivoted, side, off), side, "ball"),
          socket(start, side, "ball"),
          1e-9,
        ), `a ${side} pivot keeps the ball's floor point`);
    }

    // 7: pivot refusals and the boundary.
    const twist =
      AutoMovieMotionHumanLimits.of(context).joints.leftUpperLeg!.twist;
    const pivotBy: (yaw: number) => ReturnType<typeof AutoMovieMotionHumanFoot.pivot> =
      (yaw: number): ReturnType<typeof AutoMovieMotionHumanFoot.pivot> =>
      AutoMovieMotionHumanFoot.pivot(context, {
        phases,
        side: "left",
        point: "ball",
        yaw,
        start: "on",
        end: "off",
      });
    const overTurned: IAutoMovieMotionError = readMotionFinding(
      pivotBy(twist.maximum + 1e-6),
    );
    assert.ok(overTurned.kind === "parameter" &&
        overTurned.axis === "yaw" &&
        overTurned.feasible?.kind === "range" &&
        overTurned.feasible.minimum === twist.minimum &&
        overTurned.feasible.maximum === twist.maximum, "a pivot beyond the hip's twist is refused on yaw");
    assert.ok(pivotBy(twist.maximum).success, "a pivot exactly at the hip's twist is accepted");

    // 8: sample order.
    const forward: string[] = samples.map((t) => JSON.stringify(planted(t)));
    const backward: string[] = [];
    for (let i: number = samples.length - 1; i >= 0; --i)
      backward[i] = JSON.stringify(planted(samples[i]!));
    assert.deepEqual(backward, forward, "the plant samples identically in either order");

    // 9: the rocker replaces the pivot while both turn about the ball.
    const gait = {
      phases,
      side: "left" as const,
      point: "ball" as const,
      start: "start" as const,
      end: "on" as const,
    };
    const swing: ReadPosture = act(context, phases, [
      AutoMovieMotionHumanFoot.pivot(context, { ...gait, yaw: 30 }),
      requireMotionValue(AutoMovieMotionHumanFoot.rock(context, {
        ...gait,
        angle: 20,
        peak: "on",
        end: "off",
      })),
    ]);
    const start: FootFrame = leg(base, "left", 0);
    const angles: ReturnType<typeof humanFootHeadingPitch> =
      humanFootHeadingPitch(start.rotation!);
    const ball: IAutoMovieVector3 = socket(start, "left", "ball");
    const peak: FootFrame = leg(swing, "left", on);
    const direction: ReturnType<typeof humanFootHeadingPitch> =
      humanFootHeadingPitch(peak.rotation!);
    assert.ok(nclose(direction.heading, angles.heading, 1e-6) &&
        nclose(direction.pitch, angles.pitch - 20, 1e-6) &&
        vclose(socket(peak, "left", "ball"), ball, 1e-9), "the rock replaces the pivot and holds the ball at its peak");
  });
});

/**
 * Check prepared foot actions against displayed soles, pedals and contact windows.
 *
 * Scenarios:
 * 1. A seated heel bounces over a planted ball, then rests through the partial beat.
 * 2. A yawed sole follows a rest-to-rest slide with bearing and plant windows.
 * 3. A hinged damper pedal follows repeated partial presses about a fixed heel.
 * 4. A translating pedal reaches full travel and releases about a fixed ankle.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the four foot actions and the support each case observes.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares each public foot command on a stored human body and reads its displayed sockets, contact windows or refusals.
 * @evidence contracts/development/testing.md#independent-expectations Compares displayed travel with the authored lift, minimum-jerk slide, rotated piano plate and translating plate. Checks the released foot immediately before the track ends and the direct posture beneath it at the half-open boundary.
 */
describe("foot bounce slide", () => {
  /**
   * Raise a seated heel in repeated beats with the ball planted.
   *
   * Scenarios:
   * 1. Two complete beats at 2 Hz reach the authored heel height with a fixed
   *    ball. Both ends of the sole rest through the partial beat, the following
   *    seated hold and the film endpoint.
   * 2. A standing entry, reversed window, zero rate and unreachable lift refuse.
   *
   */
  async function checkHeelBounce(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = seatedContext(body);
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "bounce" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "bounce", length: 1.25, fixed: true },
        { name: "rest", length: 0.25, fixed: true },
      ],
    }));
    const lift: number = 0.015;
    const props = {
      phases,
      side: "left",
      start: "bounce",
      end: "rest",
      rate: 2,
      lift,
    } as const;
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanFoot.bounce(context, props));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.seat(context, { phases })),
        parts: [part],
      },
    ));
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const sockets = AutoMovieMotionHumanFoot.prepareSockets(context, {
      side: "left",
    });
    const show = (t: number): IAutoMovieMotionHumanFoot.ISocket[] =>
      sockets(posture(t, [], undefined, context.entry.posture));
    const [heel, ball] = sockets();
    const tolerance: number = AutoMovieEngineFilmTolerance.SLIP;
    for (const t of [
      1.375, 1.25, 1.125, 1, 0.875, 0.75, 0.625, 0.5, 0.375, 0.25, 0.125, 0,
    ]) {
      const [, held] = show(t);
      assert(
        vclose(held!.point, ball!.point, tolerance),
        `ball wanders at ${t} s`,
      );
    }
    for (const t of [0.25, 0.75])
      assert(nclose(show(t)[0]!.point.y - heel!.point.y, lift, tolerance), `heel peak at ${t} s`);
    for (const t of [0, 0.5, 1, 1.125, 1.25, 1.375])
      assert(vclose(show(t)[0]!.point, heel!.point, tolerance), `heel rests at ${t} s`);

    // Film playback holds the final seat tracks beyond their action-local window.
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "heel-bounce",
      performers: [{
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      composition: AutoMovieMotionHumanChain.subject("a").play({
        name: "heel-bounce",
        template: (): IAutoMovieMotionHumanPrepared => motion,
        params: {},
      }).node,
    });
    const [finalHeel, finalBall] = sockets(take.posture("a")(take.end));
    assert(
      vclose(finalHeel!.point, heel!.point, tolerance),
      "heel rests at the film end",
    );
    assert(
      vclose(finalBall!.point, ball!.point, tolerance),
      "ball rests at the film end",
    );

    assert.equal(part.contacts[0]?.kind, "plant");
    assert.equal(part.contacts[0]?.socket, "ball");
    assert.deepEqual(
      refusal(AutoMovieMotionHumanFoot.bounce(standing, props)),
      ["base", "base"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.bounce(context, { ...props, end: "bounce" }),
      ),
      ["parameter", "to"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.bounce(context, { ...props, rate: 0 }),
      ),
      ["parameter", "rate"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.bounce(context, { ...props, lift: 1 }),
      ),
      ["reach", "lift"],
    );

    const countedPhases: IAutoMovieMotionHumanPhases<"start" | "end" | "bounce" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "bounce",
          length: requireMotionValue(AutoMovieMotionHumanFoot.bounceDuration({ count: 3, rate: 5 })),
          fixed: true,
        },
        { name: "rest", length: 0.15, fixed: true },
      ],
    }));
    const countedProps = {
      phases: countedPhases,
      start: "bounce",
      end: "rest",
      side: "left",
      count: 3,
      angle: 6,
    } as const;
    const counted: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanFoot.bounce(context, countedProps));
    const countedMotion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: countedPhases,
      base: requireMotionValue(AutoMovieMotionHumanBase.seat(context, { phases: countedPhases })),
      parts: [counted],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, countedMotion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones = body.poseResolution.prepareBones(["leftFoot"]);
    const posed = (t: number) => read(t, [], undefined, context.entry.posture);
    const entry = bones.map(
      context.entry.pose,
    )[AutoMovieEngineBoneIndex.leftFoot]!.worldRotation;
    const peak = AutoMovieEngineQuaternion.multiply(
      entry,
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(6),
    );
    const angleBound = AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI / 180;
    for (const t of [0.1, 0.3, 0.5]) {
      const posture = posed(t);
      const rotation = bones.map(
        display(posture),
      )[AutoMovieEngineBoneIndex.leftFoot]!.worldRotation;
      assert(
        AutoMovieEngineQuaternion.angle(rotation, peak) <= angleBound,
        `rocker peak at ${t} s`,
      );
      assert(
        vclose(sockets(posture)[1]!.point, ball!.point, tolerance),
        `ball retained at ${t} s`,
      );
    }
    for (const t of [0.2, 0.4, 0.6, 0.7])
      assert(vclose(sockets(posed(t))[0]!.point, heel!.point, tolerance), `heel lowers at ${t} s`);
    assert.equal(counted.contacts[0]?.socket, "ball");
    assert.equal(countedPhases.time("rest"), 0.6);
    assert.equal(
      counted.events.find(({ name }) => name === "heelDown")?.time,
      0.6,
    );
    assert(
      nclose(counted.events.find(({ name }) => name === "heelPeak")!.time, 0.1),
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.bounce(context, { ...countedProps, count: 2.5 }),
      ),
      ["parameter", "count"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.bounce(context, { ...countedProps, angle: 180 }),
      ),
      ["reach", "angle"],
    );
  }

  /**
   * Move a loaded sole along the floor on a rest-to-rest quintic.
   *
   * Scenarios:
   * 1. A yawed performer slides the left sole along the root's forward axis.
   *    The sole stays above the rigid penetration bound and holds the stop.
   * 2. The prepared windows declare a bearing foot then a plant, with an
   *    explicit ball or heel when selected. The displayed slide passes audit.
   * 3. Out-of-order times, normal travel and a destination past reach refuse.
   *
   */
  async function checkSoleSlide(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const distance: number = 0.05;
    function prepare(context: IAutoMovieMotionHumanActionContext) {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "slide" | "stop"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "slide", length: 1, fixed: true },
          { name: "stop", length: 0.25, fixed: true },
        ],
      }));
      return {
        phases,
        side: "left",
        start: "slide",
        end: "stop",
        along: { x: 0, y: 0, z: distance },
      } as const;
    }
    function template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
      const props = prepare(context);
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: props.phases,
        base: AutoMovieMotionHumanBase.entered(context, props),
        parts: [requireMotionValue(AutoMovieMotionHumanFoot.slide(context, props))],
      }));
    }
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "foot-slide",
      performers: [{
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 90,
        proficiency: { type: "level", level: "trained" },
      }],
      composition: AutoMovieMotionHumanChain.subject("a").play({
        name: "foot-slide",
        anchor: "slide",
        template,
        params: {},
      }).node,
    });
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { yaw: 90 },
    );
    const pose: (t: number) => IAutoMovieMotionHumanPosture = take.posture("a");
    const sockets = AutoMovieMotionHumanFoot.prepareSockets(context, {
      side: "left",
    });
    const original: IAutoMovieVector3 = sockets()[1]!.point;
    for (const [t, progress] of [
      [0.25, 53 / 512],
      [0.5, 0.5],
      [1, 1],
      [1.125, 1],
    ]) {
      const shown: IAutoMovieMotionHumanFoot.ISocket[] = sockets(pose(t!));
      const expected: IAutoMovieVector3 = {
        ...original,
        x: original.x + distance * progress!,
      };
      assert(
        vclose(shown[1]!.point, expected, AutoMovieEngineFilmTolerance.RIGID),
        `slide path at ${t} s`,
      );
    }
    for (let frame: number = 0; frame <= 30; ++frame)
      for (const { point } of sockets(pose(frame / 24)))
        assert(point.y >= -AutoMovieEngineFilmTolerance.RIGID, `sole sinks at frame ${frame}`);
    const report: IAutoMovieMotionHumanVerdicts.IReport = AutoMovieMotionHumanVerdicts.read(
      take,
      24,
    );
    assert(report.clean, AutoMovieMotionHumanVerdicts.describe(report));

    const props = prepare(context);
    for (const socket of ["ball", "heel"] as const) {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFoot.slide(
        context,
        { ...props, part: socket },
      ));
      assert.deepEqual(
        part.contacts.map((contact) => [
          contact.kind,
          contact.socket,
          contact.start,
          contact.end,
        ]),
        [
          ["bear", socket, 0, 0.8],
          ["plant", socket, 0.8, 1],
        ],
      );
    }
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.slide(context, { ...props, end: "slide" }),
      ),
      ["parameter", "to"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.slide(context, {
          ...props,
          along: { x: 0, y: 0.1, z: 0 },
        }),
      ),
      ["parameter", "along"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.slide(context, {
          ...props,
          along: { x: 0, y: 0, z: 2 },
        }),
      ),
      ["reach", "along"],
    );
  }

  /**
   * Rock a foot against the stock upright piano's hinged damper pedal.
   *
   * Scenarios:
   *
   * 1. Two partial presses follow the rotated plate with a fixed heel.
   *    Released, peak, hold and half-ramp reads replay out of order.
   * 2. The prepared part publishes the articulation, contact and hold events.
   * 3. The heel, ball and toe return to their entry points before the track ends.
   *    The motion's final second keeps that release, while the same track end
   *    inside a longer motion gives way to the direct joints beneath it.
   * 4. An incompatible drive, overlapping holds, travel past the hinge limit and
   *    a displaced plate refuse.
   */
  async function checkHingedPedal(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const seated: IAutoMovieMotionHumanActionContext = seatedContext(body);
    const sockets = AutoMovieMotionHumanFoot.prepareSockets(seated, {
      side: "right",
    });
    const released: IAutoMovieMotionHumanFoot.ISocket[] = sockets();
    const [heel, ball] = released;
    const piano = requireArchetypeFixture(AutoMovieArchetypeUprightPiano.create());
    const plate = piano.affordances.find(({ id }) => id === "damperPedal")!;
    const hinge = piano.affordances.find(({ id }) => id === "damperPedalHinge")!;
    const rotation = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      180,
    );
    const placement: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      ball!.point,
      AutoMovieEngineQuaternion.rotateVector(rotation, plate.frame.translation),
    );
    const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      placement,
      AutoMovieEngineQuaternion.rotateVector(rotation, hinge.frame.translation),
    );
    function on(position: IAutoMovieVector3): IAutoMovieMotionHumanActionContext {
      const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
        "piano",
        piano,
        { position, rotation, fixed: true },
      );
      return motionActionContext(
        body,
        {},
        {
          posture: seated.entry.posture,
          base: seated.entry.base,
          supports: seated.entry.supports,
          props: [prop],
        },
      );
    }
    const context: IAutoMovieMotionHumanActionContext = on(placement);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "pedal"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "pedal", length: 2, fixed: true }],
    }));
    const props = {
      phases,
      side: "right",
      target: { type: "site", entity: "piano", site: "damperPedal" },
      articulation: "damperPedalHinge",
      presses: [
        { start: 0.5, end: 0.75, share: 0.5 },
        { start: 1.25, end: 1.5, share: 0.25 },
      ],
    } as const;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFoot.pedal(
      context,
      props,
    ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.seat(context, { phases })),
        parts: [part],
      },
    ));
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const beneath: IAutoMovieMotionHumanPosture = context.entry.posture;
    const show = (t: number): IAutoMovieMotionHumanFoot.ISocket[] =>
      sockets(posture(t, [], undefined, beneath));
    const tolerance: number = AutoMovieEngineFilmTolerance.RIGID;
    const insideEnd: number = AutoMovieEngineMath.adjacentFloat64(
      phases.end,
      false,
    );
    const reads: readonly (readonly [number, number])[] = [
      [1.75, 0.125],
      [0.5, 0.5],
      [0.25, 0.25],
      [1.25, 0.25],
      [1, 0],
      [0.625, 0.5],
      [0, 0],
      [insideEnd, 0],
      [0.5, 0.5],
    ];
    for (const [time, share] of reads) {
      const [shownHeel, shownBall] = show(time);
      const angle: number = (hinge.travel! * share * Math.PI) / 180;
      const fromHinge: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        shownBall!.point,
        pivot,
      );
      // The released plate and the hinge share a height. Its normal after a
      // positive rotation around world -X is (0, cos(angle), -sin(angle)).
      const gap: number = fromHinge.y * Math.cos(angle) - fromHinge.z * Math.sin(angle);
      assert(
        nclose(gap, 0, tolerance),
        `ball is ${gap} m from the plate at ${time} s`,
      );
      assert(
        vclose(shownHeel!.point, heel!.point, tolerance),
        `heel at ${time} s`,
      );
    }
    const beforeEnd: IAutoMovieMotionHumanFoot.ISocket[] = show(insideEnd);
    const atEnd: IAutoMovieMotionHumanFoot.ISocket[] = show(phases.end);
    const extended = AutoMovieMotionHumanEvaluator.prepareRead(body, {
      ...motion,
      end: phases.end + 0.25,
    });
    const atInteriorEnd: IAutoMovieMotionHumanFoot.ISocket[] = sockets(
      extended(phases.end, [], undefined, beneath),
    );
    const direct: IAutoMovieMotionHumanFoot.ISocket[] = sockets({
      ...beneath,
      limbs: {},
    });
    for (const [i, { socket, point }] of released.entries()) {
      assert(
        vclose(beforeEnd[i]!.point, point, tolerance),
        `${socket} at release`,
      );
      assert(
        vclose(atEnd[i]!.point, point, tolerance),
        `${socket} held at the motion's end`,
      );
      assert(
        vclose(atInteriorEnd[i]!.point, direct[i]!.point, tolerance),
        `${socket} beneath at the interior track end`,
      );
    }
    assert.deepEqual(part.events, [
      { name: "down1", time: 0.5 },
      { name: "up1", time: 0.75 },
      { name: "down2", time: 1.25 },
      { name: "up2", time: 1.5 },
    ]);
    assert.equal(part.drives[0]?.articulation, "damperPedalHinge");
    assert.equal(part.contacts[0]?.socket, "ball");
    assert.deepEqual(part.contacts[0]?.support, {
      kind: "prop",
      subject: "piano",
      point: "damperPedal",
    });
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.pedal(context, {
          ...props,
          articulation: "damperPedal",
        }),
      ),
      ["affordance", "articulation"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.pedal(context, {
          ...props,
          presses: [props.presses[0], { start: 0.75, end: 1 }],
        }),
      ),
      ["parameter", "presses[1]"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.pedal(context, {
          ...props,
          presses: [{ ...props.presses[0], share: 1.01 }],
        }),
      ),
      ["parameter", "presses[0]"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanFoot.pedal(
          on({
            ...placement,
            x: placement.x + 1,
          }),
          props,
        ),
      ),
      ["reach", "target"],
    );
  }

  /**
   * Press a translating plate about a fixed ankle.
   *
   * Scenarios:
   *
   * 1. A press without a hold reaches full travel and immediately releases.
   * 2. At both half-travel seconds and just before the track ends, the ball
   *    follows the plate and the ankle stays at its displayed entry point.
   */
  async function checkTranslatingPedal(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const seated: IAutoMovieMotionHumanActionContext = seatedContext(body);
    const sockets = AutoMovieMotionHumanFoot.prepareSockets(seated, {
      side: "left",
    });
    const ball: IAutoMovieVector3 = sockets()[1]!.point;
    const depth: number = 0.008;
    const rotation = AutoMovieEngineQuaternion.identity();
    const plate: IAutoMovieAffordance = {
      id: "plate",
      kind: "pedal",
      extent: null,
      width: 0.05,
      depth: 0.1,
      travel: depth,
      frame: { translation: ball, rotation, scale: { x: 1, y: 1, z: 1 } },
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "plate",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation },
      points: {},
      affordances: [plate],
      fixed: true,
      articulateSite: (_id: string, state: Readonly<Record<string, number>>): IAutoMovieAffordance => ({
        ...plate,
        frame: {
          ...plate.frame,
          translation: { ...ball, y: ball.y - (state.plate ?? 0) },
        },
      }),
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: seated.entry.posture,
        base: seated.entry.base,
        supports: seated.entry.supports,
        props: [prop],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "pedal"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "pedal", length: 1, fixed: true }],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFoot.pedal(
      context,
      {
        phases,
        side: "left",
        pivot: "ankle",
        target: { type: "site", entity: "plate", site: "plate" },
        articulation: "plate",
        presses: [{ start: 0.5, end: 0.5 }],
      },
    ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.seat(context, { phases })),
        parts: [part],
      },
    ));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      context.entry.pose,
    );
    const bones = body.poseResolution.prepareBones(["leftFoot"]);
    const insideEnd: number = AutoMovieEngineMath.adjacentFloat64(
      phases.end,
      false,
    );
    const samples: readonly (readonly [number, number])[] = [
      [0.5, 1],
      [0.75, 0.5],
      [0.25, 0.5],
      [insideEnd, 0],
    ];
    for (const [time, share] of samples) {
      const posture: IAutoMovieMotionHumanPosture = read(
        time,
        [],
        undefined,
        context.entry.posture,
      );
      const ankle: IAutoMovieVector3 = bones.map(
        display(posture),
      )[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
      const shown: IAutoMovieVector3 = sockets(posture)[1]!.point;
      assert(
        vclose(
          ankle,
          context.entry.feet.left.ankle,
          AutoMovieEngineFilmTolerance.RIGID,
        ),
        `ankle at ${time} s`,
      );
      assert(
        nclose(
          shown.y,
          ball.y - depth * share,
          AutoMovieEngineFilmTolerance.RIGID,
        ),
        `ball on the translating plate at ${time} s`,
      );
    }
    assert.deepEqual(part.events, [
      { name: "down1", time: 0.5 },
      { name: "up1", time: 0.5 },
    ]);
  }

  /** Place the prepared body in a stationary seat with both feet supported. */
  function seatedContext(body: IAutoMovieMotionHumanBody): IAutoMovieMotionHumanActionContext {
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const seat: IAutoMovieMotionHumanSeated.ISeat = {
      at: {
        x: 0,
        y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
        z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
      },
      yaw: 0,
      depth: 0.45,
    };
    const seated: IAutoMovieMotionHumanBase.IPreparedSeating =
      requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(standing, { seat }));
    return motionActionContext(
      body,
      {},
      {
        posture: seated.read(seated.times.seated),
        base: { kind: "seated", seat },
        supports: [
          ...standing.entry.supports,
          {
            part: "seat",
            kind: "seat",
            support: { kind: "ground", height: seat.at.y },
          },
        ],
      },
    );
  }

  /** Read the refusal kind and input axis from the public boundary. */
  function refusal(result: IAutoMovieResult<unknown, IAutoMovieMotionError>): readonly [string, string] {
    const finding: IAutoMovieMotionError = readMotionFinding(result);
    return [finding.kind, finding.axis];
  }

  test("Check prepared foot actions against displayed soles, pedals and contact windows", async () => {
    await checkHeelBounce();
    await checkSoleSlide();
    await checkHingedPedal();
    await checkTranslatingPedal();
  });
});
