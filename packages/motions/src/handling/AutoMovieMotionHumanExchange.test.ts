import assert from "node:assert/strict";
import {
  describe,
  test,
} from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDominance,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieVector3,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanWork,
  IAutoMovieMotionMeeting,
  IAutoMovieResolvedBones,
} from "@automovie/interface";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanExchange,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanClearance,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanReach,
} from "../index";
import {
  humanFixtureBody,
} from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  testAffordance,
} from "../internal/test/motions/testAffordance";
import {
  nclose,
  vclose,
} from "@automovie/config";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import {
  AutoMovieArchetypeDrinkware,
} from "@automovie/archetypes";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { syntheticHumanPlan } from "../internal/test/motions/synthetic/syntheticHumanPlan";

/*
 * The pump frequency of a greeting handshake, hertz (Tagne et al. 2016),
 * written here rather than read from the law.
 */
const PUMP_HERTZ: number = 2.43;

/*
 * The least both-hands hold of a hand-over, seconds: the defaults key
 * `handover.overlap` (Chan et al. 2012), written here rather than read.
 */
const OVERLAP: number = 0.1;

/** Seconds two events of one plan may differ by and still be one instant. */
const SAME: number = 1e-9;

function bottle(): IAutoMovieMotionHumanProp {
  return {
    subject: "bottle",
    frame: {
      position: { x: -0.18, y: 0.9, z: 0.3 },
      rotation: AutoMovieEngineQuaternion.identity(),
    },
    points: {},
    shapes: [
      {
        id: "glass",
        material: "glass",
        transform: {
          position: { x: 0, y: 0.095, z: 0 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        kind: "capsule",
        radius: 0.035,
        halfLength: 0.06,
      },
    ],
    // Power-grip handles laid across the bottle, the low one facing the
    // giver's front and the high one the other way, as the capture case's.
    affordances: [
      testAffordance("low", "handle", { x: 0, y: 0.06, z: 0 }, lay(0), {
        grip: "power",
        aperture: 0.07,
      }),
      testAffordance("high", "handle", { x: 0, y: 0.15, z: 0 }, lay(180), {
        grip: "power",
        aperture: 0.07,
      }),
    ],
  };
}

function lay(facing: number): ReturnType<typeof AutoMovieEngineQuaternion.identity> {
  return AutoMovieEngineQuaternion.normalize(
    AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(facing),
      AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90),
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-90),
      ),
    ),
  );
}

function segment(
  performance: IAutoMovieMotionHumanPerformance.IView,
  subject: string,
  name: string,
): IAutoMovieMotionHumanSegment {
  const found: IAutoMovieMotionHumanSegment | undefined = performance
    .segments(subject)
    .find((s: IAutoMovieMotionHumanSegment): boolean => s.name === name);
  assert.ok(found, `${subject} plays ${name}`);
  return found;
}

function event(segment: IAutoMovieMotionHumanSegment, name: string): number {
  const found = segment.motion.events.find((e) => e.name === name);
  assert.ok(found, `${segment.context.subject} publishes ${name}`);
  return found.time;
}

function shake(
  body: IAutoMovieMotionHumanBody,
  params: Partial<AutoMovieMotionHumanExchange.IHandshakeParams>,
  dominance?: Partial<IAutoMovieMotionHumanDominance>,
): AutoMovieMotionHumanPerformance {
  return new AutoMovieMotionHumanPerformance({
    seed: "exchange-shake",
    performers: (["a", "b"] as const).map((subject, i) => ({
      subject,
      body,
      at: { x: 0, y: 0, z: 0.85 * i },
      yaw: 180 * i,
      proficiency: { type: "level" as const, level: "trained" as const },
      ...(dominance === undefined ? {} : { dominance }),
    })),
    composition: AutoMovieMotionHumanChain.together(
      (["a", "b"] as const).map((subject) => ({
        chain: AutoMovieMotionHumanChain.subject(subject).play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: 0.3 },
        }),
        playing: {
          name: "handshake" as const,
          template: AutoMovieMotionHumanExchange.handshake,
          params: { partner: subject === "a" ? "b" : "a", ...params },
        },
      })),
    ).node,
  });
}

describe("AutoMovieMotionHumanExchange", () => {
  test("a transfer opens the giver's hand after the receiver's grip has held, and the receiver takes the prop", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const performance: IAutoMovieMotionHumanPerformance.IView =
      new AutoMovieMotionHumanPerformance({
        seed: "exchange-transfer",
        performers: (["a", "b"] as const).map((subject, i) => ({
          subject,
          body,
          at: { x: 0, y: 0, z: 0.85 * i },
          yaw: 180 * i,
          proficiency: { type: "level" as const, level: "trained" as const },
        })),
        props: [bottle()],
        composition: AutoMovieMotionHumanChain.together([
          {
            chain: AutoMovieMotionHumanChain.subject("b").play({
              name: "stand",
              template: AutoMovieMotionHumanEveryday.stand,
              params: { hold: 0.3 },
            }),
            playing: {
              name: "receive",
              template: AutoMovieMotionHumanExchange.receive,
              params: { prop: "bottle", partner: "a", handle: "high" },
            },
          },
          {
            chain: AutoMovieMotionHumanChain.subject("a")
              .play({
                name: "stand",
                template: AutoMovieMotionHumanEveryday.stand,
                params: { hold: 0.3 },
              })
              .play({
                name: "pickUp",
                template: AutoMovieMotionHumanHandling.pickUp,
                params: { prop: "bottle", handle: "low", hand: "right" },
              }),
            playing: {
              name: "handOver",
              template: AutoMovieMotionHumanExchange.handOver,
              params: { prop: "bottle", to: "b", handle: "high" },
            },
          },
        ] as const).node,
      });
    const giving: IAutoMovieMotionHumanSegment = segment(performance, "a", "handOver");
    const taking: IAutoMovieMotionHumanSegment = segment(performance, "b", "receive");
    const release: number = giving.offset + event(giving, "release");
    const offerEnd: number = giving.offset + event(giving, "offerEnd");
    const offered: number = giving.offset + event(giving, "offered");
    const closed: number = taking.offset + event(taking, "gripClosed");
    const taken: number = taking.offset + event(taking, "taken");
    assert.ok(
      Math.abs(release - offerEnd) <= SAME,
      `release ${release} is offerEnd ${offerEnd}`,
    );
    assert.ok(
      Math.abs(closed - offered) <= SAME,
      `the receiver closes at the shared contact: ${closed} against ${offered}`,
    );
    assert.ok(
      release - closed >= OVERLAP - SAME,
      `both hands hold for the overlap: ${release - closed} s`,
    );
    assert.ok(taken > release, `taken ${taken} after release ${release}`);
  });

  test("a shake clasps at ready, pumps its cycles at the studied rate and releases at relax", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const count of [1, 3]) {
      const performance: IAutoMovieMotionHumanPerformance.IView = shake(body, {
        count,
      });
      for (const subject of ["a", "b"]) {
        const part: IAutoMovieMotionHumanSegment = segment(
          performance,
          subject,
          "handshake",
        );
        const ready: number = event(part, "ready");
        for (const name of ["clasp", "gripClosed"])
          assert.ok(
            Math.abs(event(part, name) - ready) <= SAME,
            `${subject} ${name} at ready`,
          );
        assert.ok(
          Math.abs(event(part, "shakeEnd") - ready - count / PUMP_HERTZ) <= 1e-6,
          `${subject} pumps ${count} cycles at ${PUMP_HERTZ} Hz`,
        );
        assert.ok(
          Math.abs(event(part, "release") - event(part, "relax")) <= SAME,
          `${subject} releases at relax`,
        );
        assert.ok(event(part, "relax") >= event(part, "shakeEnd"));
      }
      const a: IAutoMovieMotionHumanSegment = segment(performance, "a", "handshake");
      const b: IAutoMovieMotionHumanSegment = segment(performance, "b", "handshake");
      assert.ok(
        Math.abs(a.offset + event(a, "ready") - b.offset - event(b, "ready")) <= 1e-6,
        "both partners clasp at one film second",
      );
    }
  });

  test("a pump count that is not a whole number of at least one is refused beside an admitted one", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const count of [0, 1.5]) {
      const refused = shake(body, { count }).errors[0];
      assert.deepEqual([refused?.kind, refused?.axis, refused?.value], ["parameter", "count", count]);
    }
    assert.deepEqual(shake(body, { count: 1 }).errors, []);
  });

  test("an unnamed hand is the performer's dominant hand", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const hand of ["left", "right"] as const) {
      const performance: IAutoMovieMotionHumanPerformance.IView = shake(
        body,
        {},
        { hand },
      );
      // At the clasp the two named hands meet, palm to palm.
      const part: IAutoMovieMotionHumanSegment = segment(performance, "a", "handshake");
      const ready: number = part.offset + event(part, "ready");
      const wrist = (subject: string, side: string): IAutoMovieVector3 =>
        performance.bones(subject)(ready)[
          AutoMovieEngineBoneIndex[`${side}Hand` as "leftHand"]
        ]!.worldPosition;
      const other: string = hand === "left" ? "right" : "left";
      const named: number = AutoMovieEngineVector3.distance(wrist("a", hand), wrist("b", hand));
      const unnamed: number = AutoMovieEngineVector3.distance(wrist("a", other), wrist("b", other));
      assert.ok(
        named < unnamed,
        `a ${hand}-handed shake joins the ${hand} hands: ${named} m against ${unnamed} m`,
      );
    }
  });
});

/**
 * A declined offer leaves and regains the displayed hand pose.
 *
 * Scenarios:
 *
 * 1. The offer starts from a resting hand or interrupts a prepared movement
 *    toward palms together. The wrist and ring finger start and finish at
 *    their displayed entry positions, and the other wrist stays there.
 * 2. The offered palm reaches the fixed site at the shared film cue. The
 *    ring finger stays outside the thigh up to the film skin allowance
 *    on the approach and the return. Both roles keep their entry support.
 * 3. The refusal holds its hand in place. Both roles publish only the
 *    given arrival and departure cues and neither publishes a grip.
 * 4. An offer fits its hand once. Reading its return, approach and hold again
 *    uses the same prepared motion.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the entry, physical gap, supports and shared clock.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Exchange.handshake directly with prepared entry poses and a typed meeting, then evaluates only its action-local tracks.
 * @evidence contracts/development/testing.md#independent-expectations The entered and offered material points come from skeletal placement, the clocks come from the supplied meeting, and the gap comes from the displayed collider pair under the existing self-contact tolerance.
 */
describe("handling handshake offer entry", () => {
  /** Read a displayed joint centre in world metres. */
  function position(bones: IAutoMovieResolvedBones, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
    return bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
  }

  /** Coincident joint centres are compared within one tenth of a millimetre. */
  const POSITION_ERROR: number = 0.0001;

  test("A declined offer leaves and regains the displayed hand pose", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const standBones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      standing.entry.pose,
    );
    const shoulder: IAutoMovieVector3 = position(standBones, "rightUpperArm");
    const chest: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      shoulder,
      position(standBones, "leftUpperArm"),
    )(0.5);
    const phases: IAutoMovieMotionHumanPhases<"approach" | "touch" | "start" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(standing, {
        phases: [
          { name: "approach", length: 0.5, fixed: true, event: false },
          { name: "touch", length: 0.5, fixed: true },
        ],
      }));
    const palms: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      standing,
      {
        phases,
        base: AutoMovieMotionHumanBase.entered(standing, { phases }),
        parts: [
          requireMotionValue(AutoMovieMotionHumanReach.meet(standing, {
            phases,
            site: {
              type: "world",
              transform: {
                position: {
                  x: chest.x,
                  y: chest.y - 0.16,
                  z: chest.z + 0.39,
                },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
              },
            },
            contact: "palms",
            times: { contact: "touch" },
          })),
        ],
      },
    ));
    const entering: IAutoMovieMotionHumanPosture = AutoMovieMotionHumanEvaluator
      .prepareRead(body, palms)(phases.time("touch") / 2, [], undefined, standing.entry.posture);
    const site: IAutoMovieVector3 = {
      x: chest.x,
      y: shoulder.y - body.measure.upperArm,
      z: shoulder.z + body.measure.forearm,
    };
    const offset: number = 3;
    const approach: number = 0.65;
    const hold: number = 0.8;
    const meeting: IAutoMovieMotionMeeting = {
      kind: "handshake",
      frame: { origin: { x: 0, y: 0, z: 0 }, yaw: 0 },
      contacts: { initiator: site, responder: site },
      normals: {
        initiator: { x: 1, y: 0, z: 0 },
        responder: { x: -1, y: 0, z: 0 },
      },
      instants: {
        ready: offset + approach,
        stroke: offset + approach,
        relax: offset + approach + hold,
      },
      roles: [
        { name: "initiator", subject: "offerer" },
        { name: "responder", subject: "refuser" },
      ],
      solid: true,
    };
    for (const posture of [standing.entry.posture, entering]) {
      let fits: number = 0;
      const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExchange.IHandshakeParams> = {
        ...motionActionContext<AutoMovieMotionHumanExchange.IHandshakeParams>(
          body,
          { partner: "refuser", outcome: "offer" },
          {
            subject: "offerer",
            offset,
            posture,
            pose: posture === entering ? display(entering) : standing.entry.pose,
            meeting: () => ({ success: true, value: meeting }),
          },
        ),
        work: (item: IAutoMovieMotionHumanWork): void => {
          if (item.kind === "fit" && item.operation === "fitHumanLimb") ++fits;
        },
      };
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExchange.handshake(context));
      assert.deepEqual(fits, 1, "one fit of the offered hand");
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const clearance: ReturnType<typeof AutoMovieMotionHumanClearance.prepareQuery> =
        AutoMovieMotionHumanClearance.prepareQuery(context, {
          parts: ["rightRingDistal"],
          subjects: [{ type: "own", bones: ["rightUpperLeg"] }],
        });
      const initial: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
        context.entry.pose,
      );
      const [ready, relax] = motion.events.map(({ time }) => time);
      const seconds: readonly number[] = [
        0,
        approach / 8,
        approach / 4,
        (3 * approach) / 8,
        approach / 2,
        (5 * approach) / 8,
        (3 * approach) / 4,
        (7 * approach) / 8,
        ready!,
        relax!,
        relax! + approach / 8,
        relax! + approach / 4,
        relax! + (3 * approach) / 8,
        relax! + approach / 2,
        relax! + (5 * approach) / 8,
        relax! + (3 * approach) / 4,
        relax! + (7 * approach) / 8,
        motion.end * (1 - Number.EPSILON),
      ];
      for (const time of seconds) {
        const at: IAutoMovieMotionHumanPosture = read(
          time,
          [],
          undefined,
          posture,
        );
        const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
          display(at),
        );
        const [distance]: NonNullable<ReturnType<ReturnType<typeof AutoMovieMotionHumanClearance.prepareQuery>>["value"]> =
          requireMotionValue(clearance(at, time));
        assert.ok(distance!.distance >= -AutoMovieEngineFilmTolerance.SELF, `the ring clears its own thigh at ${time} s`);
        assert.ok(vclose(
            position(bones, "leftHand"),
            position(initial, "leftHand"),
            POSITION_ERROR,
          ), `the passive wrist stays entered at ${time} s`);
        if (time === seconds[0] || time === seconds.at(-1))
          for (const bone of ["rightHand", "rightRingDistal"] as const)
            assert.ok(vclose(position(bones, bone), position(initial, bone), POSITION_ERROR), `${bone} recovers the entry at ${time} s`);
        if (time === ready || time === relax) {
          const wrist = bones[AutoMovieEngineBoneIndex.rightHand]!;
          const palm: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint({
            position: wrist.worldPosition,
            rotation: wrist.worldRotation,
          })(body.surfaces.sockets.palmRight.point);
          assert.ok(AutoMovieEngineVector3.distance(palm, site) <= AutoMovieEngineFilmTolerance.SITE, "the displayed palm meets the offer site");
        }
      }
      for (const time of [relax! + approach / 2, approach / 2, ready!, relax!])
        read(time, [], undefined, posture);
      assert.deepEqual(fits, 1, "the same fit serves shuffled playback");
      checkRole(motion);
    }

    const other: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExchange.IHandshakeParams> =
      motionActionContext(
        body,
        { partner: "offerer", outcome: "refuse" },
        {
          subject: "refuser",
          // The refuser takes the offerer's hand, read from the offerer.
          partners: [{ subject: "offerer", body, plan: syntheticHumanPlan({ duration: 1 }) }],
          offset,
          posture: standing.entry.posture,
          pose: standing.entry.pose,
          meeting: () => ({ success: true, value: meeting }),
        },
      );
    const refusal: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExchange.handshake(other));
    checkRole(refusal);
    const still: IAutoMovieMotionHumanPosture = AutoMovieMotionHumanEvaluator
      .prepareRead(body, refusal)(approach, [], undefined, other.entry.posture);
    assert.ok(vclose(
        position(body.poseResolution.resolveMap(display(still)), "rightHand"),
        position(standBones, "rightHand"),
        POSITION_ERROR,
      ), "the refusal keeps the entered wrist");

    function checkRole(motion: IAutoMovieMotionHumanPrepared): void {
      assert.deepEqual(motion.events.map(({ name }) => name), ["ready", "relax"], "the cues name only the declined offer");
      assert.ok(nclose(offset + motion.events[0]!.time, meeting.instants.stroke, 1e-9) &&
          nclose(offset + motion.events[1]!.time, meeting.instants.relax, 1e-9) &&
          nclose(motion.end, 2 * approach + hold, 1e-9), "the shared clock stays in film seconds");
      assert.deepEqual(motion.contacts.map(({ part, kind, support }) => [
          part,
          kind,
          support.kind,
        ]), [
          ["leftFoot", "plant", "ground"],
          ["rightFoot", "plant", "ground"],
        ], "both feet stay planted and neither role grips");
      assert.deepEqual(motion.decisive, undefined, "there is no decisive grip");
    }
  });
});

describe("handling handshake declined", () => {
  const SECONDS_ERROR: number = 1e-9;

  /** Read the displayed right wrist at a film second. */
  function rightHand(
    take: AutoMovieMotionHumanPerformance,
    subject: string,
  ): (t: number) => IAutoMovieVector3 {
    const bones: ReturnType<AutoMovieMotionHumanPerformance["bones"]> = take.bones(
      subject,
    );
    return (t: number): IAutoMovieVector3 =>
      bones(t)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
  }

  /**
   * Check a declined handshake on the shared clock and in the displayed take.
   *
   * Scenarios:
   *
   * 1. Both roles cue `ready` and `relax` at the same film seconds. Neither
   *    publishes a clasp, closure, release or grip window.
   * 2. At `ready` the offerer's hand has travelled more than 100 mm and the
   *    refuser keeps its entry pose. At the end the offered hand is back.
   *
   * Take-wide verdicts belong to the bake and the e2e template (#5009).
   */
  test("Check a declined handshake on the shared clock and in the displayed take", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const take: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "declined-handshake",
        performers: [
          {
            subject: "offerer",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
          {
            subject: "refuser",
            body,
            at: { x: 0, y: 0, z: 0.8 },
            yaw: 180,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: AutoMovieMotionHumanChain.together<
          readonly [
            AutoMovieMotionHumanExchange.IHandshakeParams,
            AutoMovieMotionHumanExchange.IHandshakeParams,
          ]
        >([
          {
            chain: AutoMovieMotionHumanChain.subject("offerer"),
            playing: {
              name: "handshake",
              template: AutoMovieMotionHumanExchange.handshake,
              params: { partner: "refuser", outcome: "offer" },
            },
          },
          {
            chain: AutoMovieMotionHumanChain.subject("refuser"),
            playing: {
              name: "handshake",
              template: AutoMovieMotionHumanExchange.handshake,
              params: { partner: "offerer", outcome: "refuse" },
            },
          },
        ]).node,
      });
    const offer: IAutoMovieMotionHumanSegment = take.segments("offerer")[0]!;
    const refusal: IAutoMovieMotionHumanSegment = take.segments("refuser")[0]!;
    for (const segment of [offer, refusal]) {
      assert.deepStrictEqual(segment.motion.events.map(({ name }) => name), ["ready", "relax"], `${segment.context.subject} publishes only the shared cues`);
      assert.ok(segment.motion.decisive === undefined &&
          segment.motion.contacts.every(({ kind }) => kind !== "grip"), `${segment.context.subject} has no clasp or grip`);
    }
    const ready: number = offer.offset + offer.motion.events[0]!.time;
    const relax: number = offer.offset + offer.motion.events[1]!.time;
    assert.ok(ready > offer.entryTime &&
        relax > ready &&
        nclose(ready, refusal.offset + refusal.motion.events[0]!.time, SECONDS_ERROR) &&
        nclose(relax, refusal.offset + refusal.motion.events[1]!.time, SECONDS_ERROR), "both roles share an ordered approach and dwell");

    const offeredHand: (t: number) => IAutoMovieVector3 = rightHand(
      take,
      "offerer",
    );
    const refusingHand: (t: number) => IAutoMovieVector3 = rightHand(
      take,
      "refuser",
    );
    assert.ok(AutoMovieEngineVector3.distance(offeredHand(offer.entryTime), offeredHand(ready)) > 0.1 &&
        AutoMovieEngineVector3.distance(refusingHand(refusal.entryTime), refusingHand(ready)) < 1e-6 &&
        AutoMovieEngineVector3.distance(offeredHand(offer.entryTime), offeredHand(offer.end)) < 0.005, "only the offering hand leaves its entry pose and returns to it");
  });
});

describe("handling receive kept offer", () => {
  const SECONDS_ERROR: number = 1e-9;

  /**
   * Pin the events and custody of both roles when the giver keeps the prop.
   *
   * Scenarios:
   *
   * 1. Withdrawal ends the offer at film 3 s. The receiving hand stops short
   *    at that second and returns without gripping.
   * 2. Decline holds the offer to film 3.5 s. The receiver adds no action event
   *    or grip. Both outcomes leave the mug held on the giver's right.
   * 3. The cuts from the offer's end keep the grip for both stand and walk.
   * 4. A named grip absent from the mug is refused on `handle`.
   */
  test("Pin the events and custody of both roles when the giver keeps the prop", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const shoulder: IAutoMovieVector3 = body.poseResolution.resolveMap(
      entry.entry.pose,
    )[
      AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
    const contact: IAutoMovieVector3 = {
      x: shoulder.x,
      y: shoulder.y - 0.32,
      z: shoulder.z + 0.27,
    };
    const met: IAutoMovieMotionMeeting = {
      kind: "handover",
      frame: { origin: { x: 0, y: 0, z: 0 }, yaw: 0 },
      roles: [
        { name: "giver", subject: "a" },
        { name: "receiver", subject: "b" },
      ],
      contacts: { giver: contact, receiver: contact },
      normals: { giver: { x: 0, y: -1, z: 0 }, receiver: { x: 0, y: 1, z: 0 } },
      instants: { ready: 3, stroke: 3, relax: 3.5 },
      solid: true,
    };
    const mug: ReturnType<typeof AutoMovieMotionHumanObject.prop> =
      AutoMovieMotionHumanObject.prop(
        "mug",
        requireArchetypeFixture(AutoMovieArchetypeDrinkware.create({ id: "mug", kind: "mug" })),
        { at: contact, yaw: 0 },
      );
    const site = { prop: "mug", handle: "handle" };
    const outcomes: readonly AutoMovieMotionHumanExchange.RetainedOutcome[] = [
      "withdraw",
      "decline",
    ];
    for (const outcome of outcomes) {
      const from: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExchange.IHandOverParams> =
        motionActionContext(
          body,
          { ...site, to: "b", outcome },
          {
            offset: 2,
            subject: "a",
            // Each role reads the other's dominant hand.
            partners: [{ subject: "b", body, plan: syntheticHumanPlan({ duration: 1 }) }],
            holds: { right: "mug" },
            props: [mug],
            meeting: () => ({ success: true, value: met }),
          },
        );
      const to: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExchange.IReceiveParams> =
        motionActionContext(
          body,
          { ...site, partner: "a", outcome },
          {
            offset: 2,
            subject: "b",
            partners: [{ subject: "a", body, plan: syntheticHumanPlan({ duration: 1 }) }],
            props: [mug],
            meeting: () => ({ success: true, value: met }),
          },
        );
      const giver: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExchange.handOver(from));
      const receiver: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanExchange.receive(to));
      const withdrawing: boolean = outcome === "withdraw";
      assert.deepStrictEqual(giver.events.map(({ name }) => name), ["offered", "offerEnd"], `${outcome} giver events`);
      assert.deepStrictEqual(receiver.events.map(({ name }) => name), withdrawing ? ["stopped"] : [], `${outcome} receiver events`);
      assert.ok(nclose(giver.events[0]!.time, 1, SECONDS_ERROR) &&
          nclose(giver.events[1]!.time, withdrawing ? 1 : 1.5, SECONDS_ERROR) &&
          nclose(giver.end, withdrawing ? 2 : 2.5, SECONDS_ERROR) &&
          nclose(receiver.end, giver.end, SECONDS_ERROR) &&
          (!withdrawing || nclose(receiver.events[0]!.time, 1, SECONDS_ERROR)), `${outcome} uses the shared clock`);
      assert.ok(giver.decisive === "offered" &&
          giver.holds.some(({ prop, side }) => prop === "mug" && side === "right") &&
          giver.contacts.some(({ kind, part, start, end, support }) =>
            kind === "grip" &&
            part === "rightHand" &&
            support.kind === "prop" &&
            support.subject === "mug" &&
            nclose(start, 0, SECONDS_ERROR) &&
            nclose(end, 1, SECONDS_ERROR),
          ) &&
          receiver.holds.length === 0 &&
          receiver.contacts.every(({ kind }) => kind !== "grip"), `${outcome} keeps the giver's grip through the return`);
      for (const cut of [giver.interrupts.stand, giver.interrupts.walk])
        assert.ok(cut?.[0]?.window.start === "offerEnd" && cut[0].keep?.includes("grip") === true, `${outcome} cut preserves custody from offerEnd`);
      if (withdrawing)
        assert.ok(receiver.defaults.some(({ key }) => key === "place.setback"), "withdrawal reports its short reach");
      const declined: ReturnType<typeof AutoMovieMotionHumanExchange.handOver> =
        AutoMovieMotionHumanExchange.handOver({
          ...from,
          params: { ...from.params, handle: "missing" },
        });
      const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(declined);
      assert.equal(declined.value, null);
      assert.equal(missing.value, "missing");
      assert.equal(missing.location?.filmTime, from.offset);
      assert.ok(missing.kind === "affordance" && missing.axis === "handle", "a missing grip is refused on handle");
    }
  });
});
