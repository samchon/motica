import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test, describe } from "vitest";
import type { IAutoMovieMotionEvent, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanComposed, IAutoMovieMotionHumanPosture, IAutoMovieMotionHumanPreparedContact, IAutoMovieMotionHumanPreparedInput, IAutoMovieMotionHumanProp, IAutoMovieMotionHumanSegment, AutoMovieHumanoidBone, AutoMovieMotionHumanChannelClaim, IAutoMoviePose, AutoMovieMotionHumanChannel, IAutoMovieMotionHumanPreparedCurve, IAutoMovieMotionHumanLayer } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { composeHumanSegment } from "./composeHumanSegment";
import type { IPerson, IPerson as IComposeHumanSegmentPerson } from "./compose-human-segment/IPerson";
import type { ISegment, ISegment as IComposeHumanSegmentSegment } from "./compose-human-segment/ISegment";
import { prepareHumanAuthoringResult } from "./prepareHumanAuthoring";

import {
  preparePosedHumanFrame,
} from "../frame-composition/preparePosedHumanFrame";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { nclose } from "@automovie/config";
import { preparedMotion } from "../test/motions/preparedMotion";
import { FADE as HUMAN_SEGMENT_CLOCK_FADE } from "../action-placement/human-segment-clock/FADE";
import {
  prepareReadHumanFrame,
} from "../frame-composition/prepareReadHumanFrame";
import { preparedCurve } from "../test/motions/preparedCurve";
import {
  prepareFindSettledHumanSegment,
} from "../action-placement/prepareFindSettledHumanSegment";
import { assertDeepClose } from "../test/motions/assertDeepClose";
test("joins and binds once per action, then samples independently after a real successor change", async () => {
  const body = await humanFixtureBody("m-average");
  const joins: string[] = [];
  const bindings: string[] = [];
  const input: IAutoMovieMotionHumanPreparedInput = {
    name: "pallet",
    target: { type: "root", entity: "pallet" },
  };
  const contacts: readonly IAutoMovieMotionHumanPreparedContact[] = [
    { part: "leftFoot", kind: "plant", start: 0, end: 1, support: { kind: "ground" } },
    { part: "rightFoot", kind: "plant", start: 0.25, end: 0.75, support: { kind: "ground" } },
  ];
  const early = [{ name: "lower", time: 1.5 }];
  const late = [{ name: "raise", time: 0.5 }];
  const first = segment(body, 0, 1, 10, input, contacts, bindings);
  const second = segment(body, 1, 4, 30, input, contacts, bindings);
  const layers = [layer("lower", early, joins), layer("raise", late, joins)];
  const placed: IPerson = {
    performer: {
      subject: "actor",
      body,
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    },
    segments: [first],
    layers,
    overlays: [],
    holds: [],
  };

  const a = composeHumanSegment(placed, first);
  assert.equal(a.motion.end, Infinity);
  assert.deepEqual(joins, ["lower", "raise"]);
  assert.deepEqual(bindings, []);
  assertRoot(a, 1.5, 12.5);
  assertRoot(a, 1.25, 12.25);
  assertRoot(a, 1.5, 12.5);
  assert.deepEqual(joins, ["lower", "raise"]);
  assert.deepEqual(bindings, ["0:pallet"]);

  const withSuccessor = { ...placed, segments: [first, second] };
  const updated = composeHumanSegment(withSuccessor, first);
  const b = composeHumanSegment(withSuccessor, second);
  assert.equal(updated.motion.end, 4);
  assert.equal(b.motion.end, Infinity);
  assert.deepEqual(updated.motion.inputs.map(({ name }) => name), ["0:pallet"]);
  assert.deepEqual(b.motion.inputs.map(({ name }) => name), ["1:pallet"]);

  assertRoot(b, 4.75, 35.75);
  assertRoot(updated, 1.75, 12.75);
  assertRoot(b, 4.25, 35.25);
  assertRoot(a, 1.5, 12.5);
  assertRoot(updated, 1.25, 12.25);
  assertRoot(b, 4.75, 35.75);
  assert.deepEqual(joins, ["lower", "raise", "lower", "raise", "lower", "raise"]);
  assert.deepEqual(bindings, ["0:pallet", "1:pallet", "0:pallet"]);
  assert.deepEqual(updated.motion.events, [...early, ...late]);
  assert.deepEqual(b.motion.events, [...early, ...late]);
  assert.deepEqual(first.motion.contacts, contacts);
  assert.deepEqual(second.motion.contacts, contacts);
});

function assertRoot(composed: IAutoMovieMotionHumanComposed, time: number, x: number): void {
  assert.deepEqual(composed.read(time, ["root"]).posture.root, { x, y: 0, z: 0 });
}

function layer(
  name: string,
  events: readonly IAutoMovieMotionEvent[],
  joins: string[],
): IAutoMovieMotionHumanSegment.ILayered {
  return {
    layer: { name, prepare: () => prepareHumanPart({ events }) },
    start: 0,
    end: Infinity,
    fade: 0,
    part: {
      ...prepareHumanPart({}),
      get events(): readonly IAutoMovieMotionEvent[] {
        joins.push(name);
        return events;
      },
    },
  };
}

function segment(
  body: IAutoMovieMotionHumanBody,
  index: number,
  offset: number,
  origin: number,
  input: IAutoMovieMotionHumanPreparedInput,
  contacts: readonly IAutoMovieMotionHumanPreparedContact[],
  bindings: string[],
): ISegment {
  const posture: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
  const pallet: IAutoMovieMotionHumanProp = {
    subject: "pallet",
    frame: { position: { x: origin, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    motion(time) {
      return { position: { x: origin + time, y: 0, z: 0 }, rotation: this.frame.rotation };
    },
  };
  const entry = motionActionContext(body, {}, { subject: "actor", offset, posture, props: [pallet] });
  const context: IAutoMovieMotionHumanActionContext = {
    ...entry,
    prop(name) {
      bindings.push(`${index}:${name}`);
      return entry.prop(name);
    },
  };
  const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanAuthoringResult(context, {
    phases: { end: 2, events: () => [] },
    base: prepareHumanPart({
      inputs: [input],
      tracks: [{
        type: "root",
        input: input.name,
        start: 0,
        end: 2,
        position: { times: [0, 2], width: 3, degree: 0, coefficients: [1, 0, 0] },
        rotation: { times: [0, 2], width: 4, degree: 0, coefficients: [0, 0, 0], origins: [0, 0, 0, 1] },
      }],
      contacts,
    }),
    parts: [],
  }));
  return {
    index,
    entry: index,
    id: `carry-${index}`,
    name: "stand",
    params: {},
    context,
    motion,
    offset,
    entryTime: offset,
    end: offset + motion.end,
    stops: [],
  };
}

/**
 * Keep the shared displayed joint at an overlay handoff and fade according to
 * the new action's ownership.
 *
 * Scenarios:
 *
 * 1. An overlay releases to the carrier when it ends alone. With a successor hand
 *    overlay, it hands its displayed digits to that successor.
 * 2. A successor with a delayed index pose blends from that displayed joint. Its
 *    newly claimed ring finger blends from the carrier at the same time.
 * 3. An outgoing little finger without a matching claim releases at the boundary
 *    while the index stays continuous.
 * 4. A successor shorter than the fade returns to the carrier at its exact end.
 *    Reordered reads preserve the same sampled angles.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases identify the shared digit, new ownership, exact seam and short release.
 * @evidence contracts/development/testing.md#behavioral-verification The placed overlay resolver captures the same predecessor state as production and evaluates the fitted poses on both sides of its boundary.
 * @evidence contracts/development/testing.md#independent-expectations A half-share is the mean of the endpoint angles. A quarter entry fade uses the literal minimum-jerk share 0.103515625, while the short action is already halfway through its release.
 */
describe("composeHumanSegment overlay handoff", () => {
  test("keeps the displayed digit across an overlay handoff and fades by the new owner", async () => {
    const { state, context } = await standingPerformanceState();
    const person: IAutoMovieMotionHumanSegment.IPerson =
      state.people[0]!;
    const segment: IAutoMovieMotionHumanSegment = person.segments[0]!;
    const base: IAutoMovieMotionHumanPosture = {
      ...person.initial,
      limbs: {},
      joints: {
        ...person.initial.joints,
        rightIndexProximal: [0, 0, 0],
        rightRingProximal: [0, 0, 0],
        rightLittleProximal: [0, 0, 0],
      },
    };
    const fade: number = HUMAN_SEGMENT_CLOCK_FADE;
    const cut: number = 1;
    const epsilon: number = 1e-5;
    const carrier: IAutoMovieMotionHumanSegment = {
      ...segment,
      end: 2,
      motion: motion(2, base.joints),
    };
    const placed: IComposeHumanSegmentPerson = {
      ...person,
      segments: [carrier],
    };
    const pose = preparePosedHumanFrame(person.performer.body);
    let composed = composeHumanSegment(placed, carrier);
    function read(t: number, entering?: number): IAutoMoviePose {
      return pose(composed.read(t, undefined, undefined, entering).posture);
    }
    function motion(
      end: number,
      joints: IAutoMovieMotionHumanPosture["joints"],
    ): IAutoMovieMotionHumanSegment["motion"] {
      return {
        ...preparedMotion.of([
          {
            type: "posture",
            name: "digits",
            slot: 0,
            over: false,
            channels: ["rightHand"],
            driven: ["rightHand"],
            start: 0,
            end,
            read: () => ({ ...base, joints }),
          },
        ]),
        end,
      };
    }
    function angle(pose: IAutoMoviePose, bone: AutoMovieHumanoidBone): number {
      return pose.joints.find((joint) => joint.bone === bone)?.flexion ?? 0;
    }
    function index(pose: IAutoMoviePose): number {
      return angle(pose, "rightIndexProximal");
    }
    function ring(pose: IAutoMoviePose): number {
      return angle(pose, "rightRingProximal");
    }

    function overlay(
      ordinal: number,
      start: number,
      end: number,
      channels: readonly AutoMovieMotionHumanChannelClaim[],
      shape: IAutoMovieMotionHumanPosture["joints"],
      entered: IAutoMoviePose,
    ): IAutoMovieMotionHumanSegment.IOverlay {
      return {
        ...segment,
        index: ordinal,
        entry: ordinal,
        id: `overlay-${ordinal}`,
        offset: start,
        entryTime: start,
        end,
        channels,
        context: {
          ...context,
          offset: start,
          get params(): never {
            throw new Error(
              "The placed overlay fixture has no authored parameters",
            );
          },
          entry: { ...context.entry, pose: entered },
        },
        motion: motion(end - start, { ...base.joints, ...shape }),
      };
    }

    person.overlays.push(
      overlay(
        0,
        0,
        cut,
        ["rightIndex", "rightLittle"],
        { rightIndexProximal: [30, 0, 0], rightLittleProximal: [20, 0, 0] },
        segment.context.entry.pose,
      ),
    );
    composed = composeHumanSegment(placed, carrier);
    assert.deepStrictEqual(index(read(cut)), 0, "a sole overlay releases at its end");
    const previous: IAutoMoviePose = read(cut, cut);
    assert.deepStrictEqual(index(previous), 30, "placement captures the predecessor's displayed digit");

    person.overlays.push(
      overlay(
        1,
        cut,
        cut + 2 * fade,
        ["rightHand"],
        { rightIndexProximal: [30, 0, 0] },
        previous,
      ),
    );
    composed = composeHumanSegment(placed, carrier);
    assert.ok([cut - epsilon, cut, cut + epsilon].every((t) =>
        nclose(index(read(t)), 30, 1e-8),
      ), "a matching raw successor keeps the predecessor's displayed digit");

    person.overlays[1] = overlay(
      1,
      cut,
      cut + 2 * fade,
      ["rightHand"],
      { rightRingProximal: [24, 0, 0] },
      previous,
    );
    composed = composeHumanSegment(placed, carrier);
    const middle: IAutoMoviePose = read(cut + fade / 2);
    assert.ok(nclose(index(read(cut + epsilon)), 30, 1e-8) &&
        nclose(ring(read(cut + epsilon)), 0, 1e-8) &&
        nclose(index(middle), 15, 1e-8) &&
        nclose(ring(middle), 12, 1e-8), "only the inherited digit starts from the old overlay");
    const reread: IAutoMoviePose = read(cut + fade / 2);
    assert.ok(nclose(index(reread), index(middle), 1e-12) &&
        nclose(ring(reread), ring(middle), 1e-12), "the transferred and newly claimed digits are independent of read order");

    person.overlays[1] = overlay(
      1,
      cut,
      cut + 2 * fade,
      ["rightIndex"],
      {},
      previous,
    );
    composed = composeHumanSegment(placed, carrier);
    const halfwayOut: IAutoMoviePose = read(cut - fade / 2);
    assert.ok(nclose(angle(halfwayOut, "rightLittleProximal"), 10, 1e-8) &&
        nclose(index(halfwayOut), 30, 1e-8) &&
        [cut - epsilon, cut, cut + epsilon].every(
          (t) =>
            nclose(angle(read(t), "rightLittleProximal"), 0, 1e-8) &&
            nclose(index(read(t)), 30, 1e-8),
        ), "an unrelated outgoing digit releases while the right index is handed on");

    const end: number = cut + fade / 2;
    person.overlays[1] = overlay(1, cut, end, ["rightHand"], {}, previous);
    composed = composeHumanSegment(placed, carrier);
    const quarter: number = 0.103515625;
    assert.ok(nclose(index(read(cut + epsilon)), 30, 1e-8) &&
        nclose(index(read(cut + fade / 4)), 30 * (1 - quarter) * 0.5, 1e-8) &&
        nclose(index(read(end - epsilon)), 0, 1e-8) &&
        index(read(end)) === 0 &&
        index(read(end + epsilon)) === 0, "a short successor joins its previous and next displays");
  });
});

/**
 * Bind independent writers once and keep all the branches a fade reads.
 *
 * Scenarios:
 * 1. Two overlays with separate hands fade in together. Both, either, and
 *    neither are read in the recursive fade. Each writer binds once. The
 *    carrier is read four times and each overlay twice, with no new bindings.
 * 2. Both hands reach full weight. At the first release, an entering read
 *    observes the departing hand and an ordinary read leaves it to the carrier.
 * 3. Reading the carrier alone and revisiting the mixed fade in reverse order
 *    preserve their displayed joint angles.
 */
describe("composeHumanSegment overlay fades", () => {
  function check(
    name: string,
    posture: IAutoMovieMotionHumanPosture,
    left: number,
    right: number,
  ): void {
    assert.ok(nclose(posture.joints.leftIndexProximal?.[0] ?? 0, left, 1e-8) &&
        nclose(posture.joints.rightIndexProximal?.[0] ?? 0, right, 1e-8), name);
  }

  type Track = "base" | "left" | "right";

  test("binds independent writers once and keeps every branch a fade reads", async () => {
    const { state } = await standingPerformanceState();
    const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const segment: IAutoMovieMotionHumanSegment = person.segments[0]!;
    const base: IAutoMovieMotionHumanPosture = {
      ...person.initial,
      limbs: {},
      joints: {
        ...person.initial.joints,
        leftIndexProximal: [0, 0, 0],
        rightIndexProximal: [0, 0, 0],
      },
    };
    const bindings: Record<Track, number> = { base: 0, left: 0, right: 0 };
    const reads: Record<Track, number> = { base: 0, left: 0, right: 0 };
    const start: number = 0.5;
    const leftEnd: number = 1.5;
    const rightEnd: number = 1.75;
    const carrier: IAutoMovieMotionHumanSegment = {
      ...segment,
      end: 2,
      motion: motion("base", 2, base.joints, ["leftHand", "rightHand"]),
    };
    const composed: IAutoMovieMotionHumanComposed = composeHumanSegment(
      {
        ...person,
        segments: [carrier],
        overlays: [
          overlay("left", 1, leftEnd, 40),
          overlay("right", 2, rightEnd, 30),
        ],
      },
      carrier,
    );
    const expected: typeof bindings = { base: 1, left: 1, right: 1 };
    assert.deepStrictEqual(bindings, expected, "one sampler per independent writer");

    const fade: number = 0.2;
    const middle: number = start + fade / 2;
    check(
      "both hands halfway through the entry fade",
      composed.read(middle).posture,
      20,
      15,
    );
    assert.deepStrictEqual(reads, {
      base: 4,
      left: 2,
      right: 2,
    }, "all four branches are read");
    check("both hands at full weight", composed.read(1).posture, 40, 30);
    check(
      "the outgoing hand at an entering read",
      composed.read(leftEnd, undefined, undefined, leftEnd).posture,
      40,
      30,
    );
    check(
      "the outgoing hand at an ordinary read",
      composed.read(leftEnd).posture,
      0,
      30,
    );
    check(
      "only the right hand halfway through release",
      composed.read(rightEnd - fade / 2).posture,
      0,
      15,
    );
    check("the carrier's own read", composed.own(middle), 0, 0);
    const full: IAutoMovieMotionHumanComposed.IShown = composed.read(1);
    check(
      "returning to the fade with nearby fits",
      composed.read(middle, undefined, { fits: full.fits, tolerance: 0 }).posture,
      20,
      15,
    );
    assert.deepStrictEqual(bindings, expected, "no sampler bindings during playback");

    function motion(
      name: Track,
      end: number,
      joints: IAutoMovieMotionHumanPosture["joints"],
      channels: readonly AutoMovieMotionHumanChannel[],
    ): IAutoMovieMotionHumanSegment["motion"] {
      const stops: [number, number] = [1, 1];
      Object.defineProperty(stops, 0, {
        get(): number {
          ++bindings[name];
          return 1;
        },
      });
      const weight: IAutoMovieMotionHumanPreparedCurve = {
        times: [0, end],
        width: 1,
        degree: 0,
        coefficients: [1],
        stops,
      };
      return {
        ...preparedMotion.of([
          {
            type: "posture",
            name,
            slot: 0,
            over: false,
            channels,
            driven: channels,
            start: 0,
            end,
            weight,
            read: (): IAutoMovieMotionHumanPosture => {
              ++reads[name];
              return { ...base, joints };
            },
          },
        ]),
        end,
      };
    }

    function overlay(
      side: "left" | "right",
      index: number,
      end: number,
      flexion: number,
    ): IAutoMovieMotionHumanSegment.IOverlay {
      return {
        ...segment,
        index,
        entry: index,
        id: side,
        offset: start,
        entryTime: start,
        end,
        channels: [`${side}Hand`],
        context: { ...segment.context, offset: start },
        motion: motion(
          side,
          end - start,
          { [`${side}IndexProximal`]: [flexion, 0, 0] },
          [`${side}Hand`],
        ),
      };
    }
  });
});

/**
 * A displayed frame reads the entered action on its local clock and holds
 * the action inside its authored endpoints.
 *
 * The first action enters at 1 s and rises one metre per second from height
 * 10 m. The second enters at 2 s before its local zero at 2.25 s. It starts
 * at height 20 m and rises at the same rate over 0.5 s. Its root track
 * covers the lead-in, and its curve holds the first key before local zero.
 *
 * Scenarios:
 *
 * 1. Before either action enters the reader returns the initial posture.
 * 2. At film second 1.5 the first action has risen by half a metre.
 * 3. At second 2.1 the second action reads its initial height.
 * 4. Past the final action's end it retains its height at action second 0.5.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the standing posture, entered action clock, delayed local zero and retained final pose.
 * @evidence contracts/development/testing.md#behavioral-verification Composes two typed prepared actions and reads their displayed postures at the staged film seconds.
 * @evidence contracts/development/testing.md#independent-expectations Root height is the authored base height plus local time clamped to the motion span: 10.5 at 1.5 s, 20 at 2.1 s and 20.5 after the last end.
 */
describe("composeHumanSegment placed posture", () => {
  test("reads the entered action on its local clock and holds it within its endpoints", async () => {
    const { state } = await standingPerformanceState();
    const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const template: IAutoMovieMotionHumanSegment = person.segments[0]!;
    const segments: readonly IComposeHumanSegmentSegment[] = [
      { offset: 1, entryTime: 1, duration: 1, base: 10 },
      { offset: 2.25, entryTime: 2, duration: 0.5, base: 20 },
    ].map(({ offset, entryTime, duration, base }, index) => ({
      ...template,
      index,
      entry: index,
      offset,
      entryTime,
      end: offset + duration,
      motion: {
        ...preparedMotion.of([
          {
            type: "root",
            start: entryTime - offset,
            end: duration,
            position: preparedCurve.line(
              duration,
              [0, base, 0],
              [0, base + duration, 0],
            ),
            rotation: preparedCurve.yaw(duration, 0),
          },
        ]),
        end: duration,
      },
    }));
    const placed: IComposeHumanSegmentPerson = { ...person, segments };
    const read = prepareReadHumanFrame({
      ...person,
      entered: undefined,
      segments: segments.map((segment) => ({
        ...segment,
        composed: composeHumanSegment(placed, segment),
      })),
    });
    for (const [time, height] of [
      [0.5, person.initial.root.y],
      [1.5, 10.5],
      [2.1, 20],
      [4, 20.5],
    ] as const)
      assert.ok(nclose(read(time).posture.root.y, height, 1e-9), `the expected root height at ${time} s`);
  });
});

/**
 * A composed segment can reuse an earlier second while its pose holds still.
 *
 * The first action enters at 1 s, lasts 2 s and holds its posture from
 * 0.5 to 1.5 action seconds. The second enters at 4 s.
 *
 * Scenarios:
 *
 * 1. No action is active before 1 s. Each action becomes active at its entry.
 * 2. Inside the still window the reader uses film second 1.5. Before the window
 *    it uses the query second.
 * 3. The first action holds its end at film second 3 until the next entry.
 * 4. The possibility of an additive layer disables the stillness substitution.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the exact action entries, a declared still window, the held end and a layer that prevents substitution.
 * @evidence contracts/development/testing.md#behavioral-verification Binds the settled segment selector and reads the composed segments' representative film seconds with and without a layer.
 * @evidence contracts/development/testing.md#independent-expectations Adding the first action's offset of 1 s gives the opening of its still window at 1.5 s and its end at 3 s. The second action enters at 4 s, so no earlier representative can cross its entry.
 */
describe("composeHumanSegment still window", () => {
  test("reuses an earlier second while the composed pose holds still", async () => {
    const { state } = await standingPerformanceState();
    const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const template: IAutoMovieMotionHumanSegment = person.segments[0]!;
    const first: IComposeHumanSegmentSegment = {
      ...template,
      offset: 1,
      entryTime: 1,
      end: 3,
      motion: {
        ...preparedMotion.of([
          {
            type: "posture",
            name: "still",
            slot: 0,
            over: false,
            start: 0,
            end: 2,
            channels: ["root"],
            driven: ["root"],
            read: () => person.initial,
            still: { start: 0.5, end: 1.5 },
          },
        ]),
        end: 2,
      },
    };
    const second: IComposeHumanSegmentSegment = {
      ...template,
      index: 1,
      entry: 1,
      offset: 4,
      entryTime: 4,
      end: 6,
      motion: { ...template.motion, end: 2 },
    };
    const placed: IComposeHumanSegmentPerson = {
      ...person,
      segments: [first, second],
    };
    const entered = prepareFindSettledHumanSegment(placed.segments);
    assert.ok(entered(0.5) === undefined && entered(1) === first && entered(4) === second, "each action enters at its film second");

    const read = composeHumanSegment(placed, first).representative;
    const next = composeHumanSegment(placed, second).representative;
    assertDeepClose([1.2, 1.6, 2.2, 2.4, 3.1, 3.5, 3.9].map(read), [1.2, 1.5, 1.5, 1.5, 3, 3, 3], "a still window and then a held endpoint");
    assertDeepClose(next(4.5), 4.5, "the next action uses its own clock");

    const part = preparedMotion.part();
    const layer: IAutoMovieMotionHumanLayer = {
      name: "sway",
      prepare: () => part,
    };
    const layered = composeHumanSegment(
      {
        ...placed,
        layers: [{ layer, start: -Infinity, end: Infinity, fade: 0, part }],
      },
      first,
    ).representative;
    assertDeepClose([1.6, 2.4].map(layered), [1.6, 2.4], "the layer keeps each requested second");
  });
});
