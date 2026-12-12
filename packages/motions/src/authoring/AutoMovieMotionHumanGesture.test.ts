import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { refuseHumanMotion } from "../internal/human-refusal-diagnostics/refuseHumanMotion";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieJointPose,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanVariation,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCut,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanGesture,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanStep,
} from "../index";
import { ZERO } from "../internal/reference-frames/ZERO";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/* A gesture's named transport, before its drawn tempo. */
const TRANSPORT: number = 0.3;

/* The tempo the take drew for a gesture, as its plan reports it. */
function drawnTempo(motion: IAutoMovieMotionHumanPrepared): number {
  const use: IAutoMovieMotionHumanVariation.IUse | undefined = motion.variations?.find(
    ({ key }: IAutoMovieMotionHumanVariation.IUse): boolean => key === "gesture.tempo",
  );
  assert.ok(use !== undefined && use.value > 0, "the gesture reports its drawn tempo");
  return use.value;
}

/**
 * A chin lift's displayed head extension over a changing carrier posture.
 *
 * 1. The gesture prepares and retracts over its named transport at the take's
 *    drawn tempo, strokes, and holds for the authored quarter second, over
 *    the carrier's changing head angle and planted feet.
 * 2. Reads replay at the exact retraction cue and at the end.
 * 3. A caller's clock with zero-length transports holds the raised head at
 *    both edges, added to the carrier's live angles.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the gesture phases, retraction cue and collapsed carrier transports.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Everyday.gesture in a placed performance, and binds the same public gesture command to a second clock over a live posture.
 * @evidence contracts/development/testing.md#independent-expectations The neutral 15-degree extension, the named 0.3 s transport at the take's reported tempo, the authored hold, minimum-jerk quarter marks and fixture's carrier angles provide independent expectations.
 */
describe("everyday gesture chin lift tracks", () => {
  /* Clinical flexion is signed, so the neutral chin lift extends by -15 degrees. */
  const EXTENSION: number = -15;

  const CARRIER_DURATION: number = 2;

  const CARRIER_FLEXION: number = 8;

  /* Sample the occurrence's displayed head and supports on its natural clock. */
  function checkCarriedGesture(body: IAutoMovieMotionHumanBody): void {
    const subject: string = "actor";
    const performer: IAutoMovieMotionHumanPerformer = {
      subject,
      body,
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const gesture: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      subject,
    )
      .play({ name: "stand", template: carry, params: {} })
      .over((overlay: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain =>
        overlay.play({
          name: "gesture",
          template: AutoMovieMotionHumanEveryday.gesture,
          params: { kind: "chinLift", hold: 0.25 },
        }),
      );
    const performance: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "chin-lift",
        performers: [performer],
        composition: gesture.node,
      });
    const { motion, offset, channels }: IAutoMovieMotionHumanSegment.IOverlay =
      performance.overlays(subject)[0]!;
    assert.deepEqual(channels, [
      "head",
    ], "only the head is claimed on the carrier");
    checkHeadTrack(motion);
    const events: readonly [string, number][] = motion.events.map(
      ({ name, time }: IAutoMovieMotionEvent): [string, number] => [name, time],
    );
    assert.deepEqual(events.map(([name]: [string, number]): string => name), ["prepare", "strokeStart", "strokeEnd", "retract"], "gesture cues in order");
    // The take's drawn tempo scales the preparation and the retraction; the
    // stroke and the authored hold keep their lengths.
    const transport: number = TRANSPORT * drawnTempo(motion);
    assert.ok(events.every(([, time]: [string, number], i: number): boolean =>
        nclose(time, [0, transport, transport + 0.8, transport + 1.05][i]!),
      ) &&
        nclose(motion.end, 2 * transport + 1.05), "bindings keep the drawn transports, the stroke and the authored hold");
    assert.deepEqual(motion.interrupts.gesture?.[0]?.window.start, "retract", "another gesture can cut at the retraction cue");

    const pose: (t: number) => IAutoMoviePose = performance.pose(subject);
    const bones: (t: number) => IAutoMovieResolvedBones = performance.bones(
      subject,
    );
    const feet: IAutoMovieResolvedBones = bones(offset);
    const ankles: readonly number[] = [
      AutoMovieEngineBoneIndex.leftFoot,
      AutoMovieEngineBoneIndex.rightFoot,
    ];
    const retraction: number = offset + events[3]![1];
    const end: number = offset + motion.end;
    const before: IAutoMoviePose = pose(retraction);
    const rest: number = headFlexion(pose(offset));
    // Flash and Hogan's minimum jerk is 53/512 of the move one quarter in.
    const quarter: number = 53 / 512;
    for (const [time, share] of [
      [end, 0],
      [offset + 0.75 * transport, 1 - quarter],
      [offset + events[1]![1], 1],
      [offset + events[2]![1], 1],
      [retraction + 0.25 * transport, 1 - quarter],
      [retraction, 1],
      [offset, 0],
      [end, 0],
    ] as const) {
      assert.ok(nclose(
          headFlexion(pose(time)),
          rest + carrierFlexion(time - offset) + EXTENSION * share,
        ), `displayed head extension at ${time} s`);
      const shown: IAutoMovieResolvedBones = bones(time);
      assert.ok(ankles.every((i: number): boolean =>
          vclose(
            shown[i]!.worldPosition,
            feet[i]!.worldPosition,
            AutoMovieEngineFilmTolerance.SITE,
          ),
        ), `both foot plants are displayed at ${time} s`);
    }
    assert.deepEqual(pose(retraction), before, "the retraction pose replays");
  }

  /* The fixture's authored minimum-jerk rise, measured from the carrier's start. */
  function carrierFlexion(t: number): number {
    const u: number = t / CARRIER_DURATION;
    return CARRIER_FLEXION * u ** 3 * (10 + u * (-15 + 6 * u));
  }

  /* Move the head throughout the gesture on a prepared carrier. */
  function carry(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"carry" | "start" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "carry", length: CARRIER_DURATION, fixed: true }],
      }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [
        requireMotionValue(AutoMovieMotionHumanPose.add(context, {
          phases,
          start: "start",
          end: "end",
          rise: CARRIER_DURATION,
          fall: 0,
          angles: { head: [CARRIER_FLEXION, 0, 0] },
        })),
      ],
      yields: ["head"],
    }));
  }

  /* Bind a step at entry and carry the plateau through a zero-length return. */
  function checkBoundClock(body: IAutoMovieMotionHumanBody): void {
    const entry: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGesture.IParams> =
      motionActionContext<IAutoMovieMotionHumanGesture.IParams>(body, {
        kind: "chinLift",
      });
    function beneath(t: number): IAutoMovieMotionHumanPosture {
      return {
        ...entry.entry.posture,
        joints: { ...entry.entry.posture.joints, head: [8 + 4 * t, 0, 0] },
      };
    }
    const context: typeof entry = {
      ...entry,
      carrier: {
        name: "stand",
        posture: (): never => {
          throw new Error("The prepared gesture reads the laid carrier instead");
        },
        frame: (): never => {
          throw new Error("The head reads no carrier frame");
        },
      },
    };
    const phases: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "prepare", length: 0, fixed: true },
          { name: "strokeStart", length: 0.6, fixed: true },
          { name: "strokeEnd", length: 0, fixed: true },
          { name: "retract", length: 0, fixed: true },
        ],
      }));
    const bound: IAutoMovieMotionHumanGesture.IBoundStroke =
      requireMotionValue(requireMotionValue(AutoMovieMotionHumanGesture.prepareStroke(context, context.params)).bind(
        phases,
      ));
    checkHeadTrack(bound.part);
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: bound.part,
        parts: [],
      }));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    for (const t of [0.6, 0, 0.2, 0.6, 0]) {
      const shown: IAutoMoviePose = display(read(t, [], ["head"], beneath(t)));
      assert.ok(nclose(headFlexion(shown), 8 + 4 * t + EXTENSION), `the chosen clock adds the extension to the live head at ${t} s`);
    }
  }

  /* Check the overlay's sole additive head track. */
  function checkHeadTrack(
    part: Pick<IAutoMovieMotionHumanPrepared, "tracks">,
  ): void {
    assert.deepEqual(part.tracks.map((track: IAutoMovieMotionHumanPreparedTrack): string[] =>
        track.type === "joint"
          ? [track.type, track.bone, track.blend]
          : [track.type],
      ), [["joint", "head", "add"]], "the overlay publishes only a head track");
  }

  /* Read the clinical angle from the displayed pose. */
  function headFlexion(pose: IAutoMoviePose): number {
    return (
      pose.joints.find(({ bone }: IAutoMovieJointPose): boolean => bone === "head")!
        .flexion ?? 0
    );
  }

  test("A chin lift's displayed head extension over a changing carrier posture", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    checkCarriedGesture(body);
    checkBoundClock(body);
  });
});

/**
 * A standalone chin lift keeps the stance and hands off its open foot goals.
 *
 * Scenarios:
 *
 * 1. On the floor and on a translating, rolling deck, cut from the settled
 *    stance into the gesture without a blend. Sample the gesture at its rise,
 *    hold and terminal times. Compare a prepared Stand driven by the same
 *    head envelope and passive stance joints.
 * 2. Cut exactly at retraction. Read both entries and the new action's head,
 *    and check the outgoing plants and the held cup on the live path.
 * 3. Bind a clock with both transports collapsed and read its raised head
 *    at the coincident opening and terminal cues.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the two supports, head witnesses, exact cut and collapsed transports.
 * @evidence contracts/development/testing.md#behavioral-verification Places the public gesture and a public Stand command with the same head envelope, then reads the active pose, outgoing terminal sample and following action's entry.
 * @evidence contracts/development/testing.md#independent-expectations Flash and Hogan's minimum-jerk polynomial gives a quarter-rise share of 53/512. The support translates at 0.12 m/s and rolls at 2 degrees per second. A planted point stays fixed in its support frame.
 */
describe("everyday gesture standalone chin lift", () => {
  const ORIGIN: number = 0.5;

  const PREFIX_CUT: number = 0.5;

  const EXTENSION: number = -15;

  const HOLD: number = 0.25;

  // A probe cut after every drawn retraction cue (a 0.3 s preparation within
  // two 7 % tempo spreads, the 0.8 s stroke and the hold) and before every
  // drawn end.
  const PROBE_CUT: number = ORIGIN + 1.5;

  const EPS: number = 1e-6;

  const CLOCK_EPS: number = 1e-12;

  type GestureContext = IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanGesture.IParams
  >;

  /* Observe the authored and displayed pose on each side of the retraction cut. */
  function checkStance(
    actor: IAutoMovieMotionHumanPerformer,
    deck?: IAutoMovieMotionHumanProp,
  ): void {
    const basis: string = deck?.subject ?? "ground";
    // The drawn cues, read from the gesture's own plan in a probe take keyed
    // like the real ones.
    const probed: IAutoMovieMotionHumanPrepared = take(
      actor,
      AutoMovieMotionHumanEveryday.gesture,
      PROBE_CUT,
      deck,
    ).segments(actor.subject)[1]!.motion;
    const cue = (name: string): number =>
      probed.events.find((event: IAutoMovieMotionEvent): boolean => event.name === name)!.time;
    // The take's drawn tempo scales the preparation and the retraction.
    const transport: number = TRANSPORT * drawnTempo(probed);
    const rise: number = cue("strokeStart");
    const strokeEnd: number = cue("strokeEnd");
    const RETRACT: number = cue("retract");
    const CUT: number = ORIGIN + RETRACT;
    assert.ok(nclose(rise, transport, CLOCK_EPS) && nclose(strokeEnd - rise, 0.8, CLOCK_EPS) && nclose(RETRACT - strokeEnd, HOLD, CLOCK_EPS), `${basis} the drawn preparation, the stroke and the authored hold keep their lengths`);
    const live: AutoMovieMotionHumanPerformance = take(
      actor,
      AutoMovieMotionHumanEveryday.gesture,
      CUT,
      deck,
    );
    const keyed: AutoMovieMotionHumanPerformance = take(actor, keyedLift, CUT, deck);
    const [, outgoing, incoming]: readonly IAutoMovieMotionHumanSegment[] =
      live.segments(actor.subject);
    const [, native, next]: readonly IAutoMovieMotionHumanSegment[] =
      keyed.segments(actor.subject);
    const readLive: (t: number) => IAutoMoviePose = live.pose(actor.subject);
    const readKeyed: (t: number) => IAutoMoviePose = keyed.pose(actor.subject);
    const neutral: number = actor.body.upright.joints.head?.[0] ?? 0;
    for (const [local, share] of [
      [rise / 4, 53 / 512],
      [rise, 1],
      [strokeEnd, 1],
      [0, 0],
      [rise / 4, 53 / 512],
    ] as const) {
      const expected: number = neutral + EXTENSION * share;
      const liveHead: number = head(readLive(ORIGIN + local));
      const keyedHead: number = head(readKeyed(ORIGIN + local));
      assert.ok(nclose(liveHead, expected, EPS) && nclose(keyedHead, expected, EPS), `${basis} head at ${local} s: expected ${expected} degrees, gesture ${liveHead}, keyed ${keyedHead}`);
    }
    const end: number = RETRACT + transport;
    const liveEnd: IAutoMovieMotionHumanPosture = terminal(
      actor.body,
      outgoing!,
      [],
    );
    const nativeEnd: IAutoMovieMotionHumanPosture = terminal(
      actor.body,
      native!,
      deck === undefined
        ? []
        : [
            {
              transform: deckFrame(ORIGIN + end),
              velocity: ZERO,
              angularVelocity: ZERO,
              acceleration: ZERO,
            },
          ],
    );
    assert.ok(nclose(outgoing!.motion.end, end, CLOCK_EPS) &&
        nclose(native!.motion.end, end, CLOCK_EPS) &&
        nclose(liveEnd.joints.head![0], neutral, EPS) &&
        nclose(nativeEnd.joints.head![0], neutral, EPS), `${basis} exact returned head at the authored end`);

    const entry: IAutoMovieMotionHumanEntryState = incoming!.context.entry;
    const keyedEntry: IAutoMovieMotionHumanEntryState = next!.context.entry;
    assert.ok(nclose(outgoing!.offset, ORIGIN, CLOCK_EPS) &&
        nclose(entry.time, CUT, CLOCK_EPS) &&
        nclose(outgoing!.end, CUT, CLOCK_EPS) &&
        nclose(keyedEntry.time, CUT, CLOCK_EPS) &&
        nclose(entry.posture.joints.head![0], neutral + EXTENSION, EPS) &&
        nclose(head(entry.pose), neutral + EXTENSION, EPS) &&
        nclose(head(readLive(CUT + 1e-5)), neutral + EXTENSION, EPS) &&
        nclose(head(keyedEntry.pose), neutral + EXTENSION, EPS) &&
        nclose(head(readKeyed(CUT + 1e-5)), neutral + EXTENSION, EPS), `${basis} exact cut leaves the next action at the raised head`);
    assert.ok(entry.holds.left === "cup" &&
        entry.feet.left.planted &&
        entry.feet.right.planted &&
        entry.posture.limbs.leftLeg !== undefined &&
        entry.posture.limbs.rightLeg !== undefined &&
        entry.supports.length === 2 &&
        entry.supports.every(({ support }): boolean =>
          deck === undefined
            ? support.kind === "ground"
            : support.kind === "prop" && support.subject === basis,
        ), `${basis} live Stand hands on open foot targets and custody`);
    assert.ok(keyedEntry.posture.limbs.leftLeg === undefined &&
        keyedEntry.posture.limbs.rightLeg === undefined, `${basis} keyed Stand enters with closed leg joints`);
    const settled: number = ORIGIN + 0.75;
    const bones: IAutoMovieResolvedBones = live.bones(actor.subject)(settled);
    const local: (point: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareLocalPoint(deckFrame(settled));
    const point: (point: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(deckFrame(CUT));
    for (const side of ["left", "right"] as const) {
      const index: number = AutoMovieEngineBoneIndex[`${side}Foot`];
      const world: IAutoMovieVector3 = bones[index]!.worldPosition;
      assert.ok(vclose(
          entry.feet[side].ankle,
          deck === undefined ? world : point(local(world)),
          AutoMovieEngineFilmTolerance.SLIP,
        ), `${basis} ${side} foot stays on its material support through the cut`);
    }
    if (deck !== undefined)
      assert.ok(nclose(entry.posture.roll, 0, EPS) &&
          nclose(liveEnd.roll, 0, EPS) &&
          nclose(keyedEntry.posture.roll, 2 * RETRACT, EPS) &&
          nclose(nativeEnd.roll, 2 * end, EPS) &&
          qclose(
            readLive(settled).root!.rotation,
            AutoMovieEngineQuaternion.identity(),
            EPS,
          ) &&
          qclose(
            readKeyed(settled).root!.rotation,
            deckFrame(settled).rotation,
            EPS,
          ), "the live root stays upright while the keyed root takes the deck roll");
  }

  /* Place the same stance, gesture clock and successor in each take. */
  function take(
    actor: IAutoMovieMotionHumanPerformer,
    gesture: (context: GestureContext) => IAutoMovieMotionHumanPrepared | ReturnType<typeof AutoMovieMotionHumanEveryday.gesture>,
    cut: number,
    deck?: IAutoMovieMotionHumanProp,
  ): AutoMovieMotionHumanPerformance {
    const cup: IAutoMovieMotionHumanProp = {
      subject: "cup",
      frame: deckFrame(0),
      points: {},
    };
    function prefix(
      context: IAutoMovieMotionHumanActionContext,
    ): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "stance"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "stance", length: ORIGIN / PREFIX_CUT, fixed: true }],
      }));
      const base: IAutoMovieMotionHumanPreparedPart =
        requireMotionValue(AutoMovieMotionHumanBase.stand(context, {
          phases,
          sway: 0,
          ...(deck === undefined ? {} : { on: deck.subject }),
        }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: { ...base, holds: [{ side: "left", prop: cup.subject, start: 0 }] },
        parts: [],
        // Isolate the head's authored transport from the preceding cut's blend.
        interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
          rows: [
            {
              target: "gesture",
              window: { start: PREFIX_CUT, end: PREFIX_CUT },
              blend: 0,
            },
          ],
        })),
      }));
    }
    return new AutoMovieMotionHumanPerformance({
      seed: "standalone-chin-lift",
      performers: [actor],
      props: deck === undefined ? [cup] : [cup, deck],
      composition: AutoMovieMotionHumanChain.subject(actor.subject)
        .play({ name: "stance", template: prefix, params: {} })
        .until({ type: "share", ratio: PREFIX_CUT })
        .play({
          name: "gesture",
          template: gesture,
          params: { kind: "chinLift", hold: HOLD },
        })
        .play({ name: "stand", template: entered, params: {} })
        .sync({ of: "clock", event: "cut" }).node,
      cues: { clock: [{ name: "cut", time: cut }] },
    });
  }

  /* The existing public native commands as a candidate stance replacement. */
  function keyedLift(context: GestureContext): IAutoMovieMotionHumanPrepared {
    const { phases }: IAutoMovieMotionHumanGesture.IPreparedStroke =
      requireMotionValue(AutoMovieMotionHumanGesture.prepareStroke(context, context.params));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: passiveJoints(requireMotionValue(AutoMovieMotionHumanBase.stand(context, { phases }))),
      parts: [
        requireMotionValue(AutoMovieMotionHumanPose.add(context, {
          phases,
          start: "prepare",
          end: "end",
          rise: phases.time("strokeStart"),
          fall: phases.end - phases.time("retract"),
          angles: { head: [EXTENSION, 0, 0] },
        })),
      ],
      interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
        rows: [{ target: "stand", window: "anytime", blend: 0 }],
      })),
    }));
  }

  /* Consume the state handed off by the cut. */
  function entered(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", length: 0.5, fixed: true }],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: passiveJoints(AutoMovieMotionHumanBase.entered(context, { phases })),
      parts: [],
    }));
  }

  /* Keep the test's base joints available to the existing cup hold. */
  function passiveJoints(
    part: IAutoMovieMotionHumanPreparedPart,
  ): IAutoMovieMotionHumanPreparedPart {
    return {
      ...part,
      tracks: part.tracks.map(
        (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack =>
          track.type === "joint" ? { ...track, driven: false } : track,
      ),
    };
  }

  /* A caller's selected clock can step at entry and stay raised at its end. */
  function checkCollapsed(body: IAutoMovieMotionHumanBody): void {
    const context: GestureContext =
      motionActionContext<IAutoMovieMotionHumanGesture.IParams>(body, {
        kind: "chinLift",
      });
    const phases: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "prepare", length: 0, fixed: true },
          { name: "strokeStart", length: 0.625, fixed: true },
          { name: "strokeEnd", length: 0, fixed: true },
          { name: "retract", length: 0, fixed: true },
        ],
      }));
    const bound: IAutoMovieMotionHumanGesture.IBoundStroke =
      requireMotionValue(requireMotionValue(AutoMovieMotionHumanGesture.prepareStroke(context, context.params)).bind(
        phases,
      ));
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: { ...phases, events: () => [] },
        base: bound.part,
        parts: [],
      }));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const raised: number = (body.upright.joints.head?.[0] ?? 0) + EXTENSION;
    for (const t of [phases.end, 0, 0.25, phases.end])
      assert.ok(nclose(
          read(t, [], ["head"], context.entry.posture).joints.head![0],
          raised,
          EPS,
        ), `collapsed stance transport keeps the raised head at ${t} s`);
  }

  /* The evaluator reads the outgoing motion's natural end even after an early cut. */
  function terminal(
    body: IAutoMovieMotionHumanBody,
    segment: IAutoMovieMotionHumanSegment,
    frames: readonly IAutoMovieMotionFrameSample[],
  ): IAutoMovieMotionHumanPosture {
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, segment.motion);
    return read(
      segment.motion.end,
      frames,
      ["root", "head"],
      segment.context.entry.posture,
    );
  }

  /* The platform begins moving when the initial stance has settled. */
  function deckFrame(t: number): IAutoMovieRigidTransform {
    const local: number = Math.max(0, t - ORIGIN);
    const half: number = (local * Math.PI) / 180;
    return {
      position: { x: 0.12 * local, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) },
    };
  }

  function head(pose: IAutoMoviePose): number {
    return pose.joints.find(({ bone }) => bone === "head")?.flexion ?? 0;
  }

  test("A standalone chin lift keeps the stance and hands off its open foot goals", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body,
      at: ZERO,
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const deck: IAutoMovieMotionHumanProp = {
      subject: "deck",
      frame: deckFrame(0),
      points: {},
      motion: deckFrame,
    };
    checkStance(actor);
    checkStance(actor, deck);
    checkCollapsed(body);
  });
});

/**
 * A raised hand bound over a stepping turn keeps the turn.
 *
 * Scenarios:
 * 1. Bind a `raiseHand` stroke over a quarter-turn `Step.shuffle` built from
 *    the stroke's own spans. The bound part writes the raised arm and hand,
 *    and neither the root nor a leg.
 * 2. The displayed root turns and steps as the shuffle alone moves it, at
 *    each step's middle and at the turn's end.
 * 3. The raised hand stands above its shoulder through the hold.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the claimed channels, the kept turn and the raised hand.
 * @evidence contracts/development/testing.md#behavioral-verification Binds the public stroke over a public shuffle and reads both through the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations The shuffle prepared alone gives the root the stroke must keep.
 */
describe("gesture stroke over parts beneath", () => {
  test("a point that loses its target during binding returns the film finding without a hand track", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { offset: 3 });
    const target: NonNullable<IAutoMovieMotionHumanGesture.IParams["target"]> = {
      kind: "point", frame: "world", at: { x: -0.3, y: 1.2, z: 1 },
    };
    const read: ReturnType<typeof context.prepareAim> = context.prepareAim(target);
    const stroke: IAutoMovieMotionHumanGesture.IPreparedStroke = requireMotionValue(
      AutoMovieMotionHumanGesture.prepareStroke({
        ...context,
        prepareAim: (): typeof read => (time: number): ReturnType<typeof read> =>
          time === context.offset ? read(time) : refuseHumanMotion({
            kind: "participant", axis: "target.subject", value: "partner",
            reason: "the partner has left the scene", fix: "end the gesture before departure",
          }, time),
      }, { kind: "point", target }),
    );
    const bound: ReturnType<typeof stroke.bind> = stroke.bind(stroke.phases);
    assert.ok(!bound.success);
    assert.equal(bound.value, null);
    assert.equal(bound.errors[0]?.path, "target.subject");
    assert.equal(bound.errors[0]?.location?.filmTime, context.offset + stroke.phases.end);
  });

  test("A raised hand bound over a stepping turn keeps the turn", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const stroke: IAutoMovieMotionHumanGesture.IPreparedStroke =
      requireMotionValue(AutoMovieMotionHumanGesture.prepareStroke(context, {
        kind: "raiseHand",
        hand: "right",
        hold: 1,
      }));
    const natural = stroke.phases;
    function span(
      from: IAutoMovieMotionHumanGesture.Instant,
      to: IAutoMovieMotionHumanGesture.Instant,
    ): number {
      return natural.time(to) - natural.time(from);
    }
    const phases: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "prepare", length: span("prepare", "strokeStart"), fixed: true },
          { name: "strokeStart", length: span("strokeStart", "strokeEnd"), fixed: true },
          { name: "strokeEnd", length: span("strokeEnd", "retract"), fixed: true },
          { name: "retract", length: span("retract", "end"), fixed: true },
        ],
      }));
    const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanStep.shuffle(
      context,
      {
        phases,
        travel: { x: 0, y: 0, z: 0 },
        start: "strokeEnd",
        end: "retract",
        count: 2,
        turn: 90,
        pivot: "right",
      },
    ));
    const bound: IAutoMovieMotionHumanPreparedPart = requireMotionValue(stroke.bind(phases, [base])).part;
    const written: readonly string[] = bound.tracks.flatMap(
      (track: IAutoMovieMotionHumanPreparedTrack): readonly string[] =>
        track.type === "posture" ? track.channels : [],
    );
    assert.ok(written.includes("rightArm") && written.includes("rightHand"), "the stroke writes the raised arm and hand");
    for (const channel of ["root", "leftLeg", "rightLeg"])
      assert.ok(!written.includes(channel), `the stroke leaves ${channel} to the shuffle`);

    const together: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      { phases: { ...phases, events: () => [] }, base, parts: [bound] },
    ));
    const alone: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      { phases, base, parts: [] },
    ));
    const readTogether = AutoMovieMotionHumanEvaluator.prepareRead(body, together);
    const readAlone = AutoMovieMotionHumanEvaluator.prepareRead(body, alone);
    const hold: number = phases.time("strokeEnd");
    const turned: number = phases.time("retract");
    for (const t of [hold + (turned - hold) / 4, hold + (3 * (turned - hold)) / 4, turned]) {
      const shown: IAutoMovieMotionHumanPosture = readTogether(t, [], undefined, context.entry.posture);
      const stepped: IAutoMovieMotionHumanPosture = readAlone(t, [], undefined, context.entry.posture);
      assert.ok(vclose(shown.root, stepped.root, 1e-9), `the root steps as the shuffle alone at ${t} s`);
      assert.ok(nclose(shown.yaw, stepped.yaw, 1e-9), `the body turns as the shuffle alone at ${t} s`);
    }
    assert.ok(Math.abs(readAlone(turned, [], undefined, context.entry.posture).yaw - context.entry.posture.yaw) > 45, "the shuffle turns the body");

    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    for (const t of [hold, turned]) {
      const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
        display(readTogether(t, [], undefined, context.entry.posture)),
      );
      const hand: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
      const shoulder: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
      assert.ok(hand.y > shoulder.y, `the raised hand stands above its shoulder at ${t} s`);
    }
  });
});
