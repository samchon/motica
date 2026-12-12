import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanFollow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedFits,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";
import { fitHumanSegment } from "./fitHumanSegment";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";

function verifyOpenedSample(
  person: IAutoMovieMotionHumanSegment.IPerson,
  segment: IAutoMovieMotionHumanSegment,
): void {
  const { context } = segment;
  const stance: IAutoMovieMotionHumanPosture = {
    ...context.entry.posture,
    joints: {
      ...context.entry.posture.joints,
      leftUpperLeg: [28, 0, 0],
      leftLowerLeg: [56, 0, 0],
      leftFoot: [28, 0, 0],
    },
    limbs: {},
  };
  const { bones } = motionActionContext.prepareDisplay(context.body)(stance);
  const posture: IAutoMovieMotionHumanPosture = {
    ...stance,
    limbs: {
      leftLeg: {
        point: bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition,
        bend: bones[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition,
      },
    },
  };
  const end: number = 0.25;
  const exact: number = 0.125;
  const rounded: number = 0.11;
  const shifted: number = 1 + rounded - 1;
  const reads: number[] = [];
  function prepare(offset: number): IAutoMovieMotionHumanPreparedFits {
    reads.length = 0;
    const motion: IAutoMovieMotionHumanSegment["motion"] = requireMotionValue(fitHumanSegment(person, {
      ...segment,
      context: { ...context, offset },
      offset,
      end: offset + end,
      motion: {
        ...preparedMotion.of([
          {
            type: "posture",
            name: "stance",
            slot: 0,
            over: false,
            start: 0,
            end,
            channels: ["root", "leftLeg"],
            driven: ["root", "leftLeg"],
            read: (t: number): IAutoMovieMotionHumanPosture => {
              reads.push(t);
              return posture;
            },
          },
          { type: "goals", of: "stance", slot: 0, start: 0, end },
        ]),
        end,
        events: [
          { name: "rounded", time: rounded },
          { name: "exact", time: exact },
        ],
      },
    }));
    const track = motion.tracks.find((candidate) => candidate.type === "goals");
    assert.ok(track?.fits);
    return track.fits;
  }
  function count(t: number): number {
    return reads.filter((time: number): boolean => time === t).length;
  }

  const unshifted = prepare(0);
  assert.equal(count(0), 1, "one shared read at action zero");
  assert.equal(count(exact), 1, "one read at the exact event");
  assert.equal(count(rounded), 1, "one read at the event without placement");
  const placed = prepare(1);
  assert.equal(count(0), 1, "one shared read at shifted action zero");
  assert.equal(count(exact), 1, "one read at the shifted exact event");
  assert.notEqual(shifted, rounded, "fixture has a rounded placement");
  assert.equal(count(rounded), 1, "goal reader sees the authored event");
  assert.equal(count(shifted), 1, "display reader sees the rounded second");

  const preparedReads: number = reads.length;
  for (const t of [exact, 0, rounded, exact, end, 0]) {
    const want = unshifted.near(t).leftLeg;
    const actual = placed.near(t).leftLeg;
    assert.ok(want && actual, `left leg has a seed at ${t} s`);
    assert.equal(actual.branch, want.branch, `left leg branch at ${t} s`);
    assert.ok(nclose(actual.swivel, want.swivel, 1e-9), `swivel at ${t} s`);
  }
  assert.equal(reads.length, preparedReads, "replay uses prepared seeds");
}

/**
 * Limb preparation leaves a live follower's channels to the follower.
 *
 * Scenarios with the left arm following over [1, 2) s and head over [1.5, 3) s:
 *
 * 1. Before and after both windows, the whole posture is read.
 * 2. At 1 s only the left arm is excluded.
 * 3. At 1.5 s both the left arm and head are excluded.
 * 4. At 2 s the left arm returns, and at 3 s the whole posture is read.
 * 5. An action without follow windows reads only the whole posture.
 * 6. Leg and arm preparation share the source at zero when the opening is
 *    independent. Shifting the action to 1 s keeps one read at 0.125 s and two
 *    at the rounded 0.11 s event.
 * 7. Prepared leg seeds replay in shuffled order without source reads.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names overlapping follow windows, exact and rounded placement, and shuffled replay.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares placed limb fits with counted full and channel-specific readers. Named events expose the boundary reads, and the returned seeds expose repeated and shuffled playback.
 * @evidence contracts/development/testing.md#independent-expectations The two follow intervals determine channel demand. The two fit passes start at zero. Adding and subtracting 1 preserves 0.125 exactly and changes 0.11. The leg goal comes from a separately posed bent stance.
 */
describe("fitHumanSegment", () => {
  test("leaves a live follower its channels and shares placed reads with replayed leg seeds", async () => {
    const { state } = await standingPerformanceState();
    const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const segment: IAutoMovieMotionHumanSegment = person.segments[0]!;
    const posture: IAutoMovieMotionHumanPosture = {
      ...person.initial,
      limbs: {},
    };
    const reads: (readonly [number, readonly AutoMovieMotionHumanChannel[] | undefined])[] = [];
    const instants: readonly number[] = [0.5, 1, 1.5, 2, 3, 3.5];

    function fit(follows: readonly IAutoMovieMotionHumanFollow[]): void {
      requireMotionValue(fitHumanSegment(person, {
        ...segment,
        end: 4,
        motion: {
          ...preparedMotion.of([
            {
              type: "posture",
              name: "follow",
              slot: 0,
              over: false,
              start: 0,
              end: 4,
              channels: ["root", "head", "leftArm"],
              driven: ["root", "head", "leftArm"],
              follows,
              read: (t: number): IAutoMovieMotionHumanPosture => {
                reads.push([t, undefined]);
                return posture;
              },
              prepareRead: (channels) => (t: number): IAutoMovieMotionHumanPosture => {
                reads.push([t, channels]);
                return posture;
              },
            },
            { type: "goals", of: "follow", slot: 0, start: 0, end: 4 },
          ]),
          end: 4,
          events: instants.map((time, index) => ({ name: `read${index}`, time })),
        },
      }));
    }

    const withoutBoth: readonly AutoMovieMotionHumanChannel[] = [
      "root",
      "trunk",
      "leftLeg",
      "rightLeg",
      "leftHand",
      "rightHand",
      "rightArm",
    ];
    const withoutArm: readonly AutoMovieMotionHumanChannel[] = [
      "root",
      "trunk",
      "head",
      "leftLeg",
      "rightLeg",
      "leftHand",
      "rightHand",
      "rightArm",
    ];
    const withoutHead: readonly AutoMovieMotionHumanChannel[] = [
      "root",
      "trunk",
      "leftLeg",
      "rightLeg",
      "leftHand",
      "rightHand",
      "leftArm",
      "rightArm",
    ];
    fit([
      { channel: "leftArm", start: 1, end: 2 },
      { channel: "head", start: 1.5, end: 3 },
    ]);
    assert.equal(
      reads.filter(([time]) => time === 0).length,
      2,
      "a follower's preparation retains its separate source reads",
    );
    for (const [time, expected] of [
      [0.5, undefined],
      [1, withoutArm],
      [1.5, withoutBoth],
      [2, withoutHead],
      [3, undefined],
      [3.5, undefined],
    ] as const) {
      const there = reads.filter(([t]) => t === time);
      assert.ok(there.length !== 0 &&
          there.every(([, given]) => given?.join() === expected?.join()), `only unfollowed channels are read at ${time} s`);
    }

    reads.length = 0;
    fit([]);
    assert.ok(reads.length !== 0 && reads.every(([, channels]) => channels === undefined), "an action without follows reads the whole posture");
    verifyOpenedSample(person, segment);
  });
});
