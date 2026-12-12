import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRandom,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanConversation,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionTarget,
  IAutoMovieQuaternion,
  IAutoMovieRandom,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanConversation,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanLook,
  AutoMovieMotionHumanPerformance,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * Each change of speaker opens a glance at the same partner's face.
 *
 * Scenarios:
 *
 * 1. At second 1, the participant looks at the partner who starts speaking.
 * 2. At second 3, the participant looks at that partner when taking the floor.
 * 3. The anchored second turn replays when the preceding turn is removed.
 * 4. The glance command and its template refuse a negative start, a
 *    zero-length turn and a duplicate anchor.
 */
describe("everyday conversation gaze plan", () => {
  test("Each change of speaker opens a glance at the same partner's face", () => {
    const reply: IAutoMovieMotionHumanConversation.ITurn = {
      speaker: "listener",
      start: 3,
      end: 15,
      anchor: "reply",
    };
    const props: Parameters<typeof AutoMovieMotionHumanConversation.gaze>[0] = {
      subject: "listener",
      partner: "partner",
      eyes: 1.6,
      random: AutoMovieEngineRandom.createRandom(
        AutoMovieEngineRandom.deriveSeed("conversation-partner"),
      ),
      turns: [{ speaker: "partner", start: 1, end: 2 }, reply],
    };
    const layers: IAutoMovieMotionHumanGaze.ILayer[] =
      requireMotionValue(AutoMovieMotionHumanConversation.gaze(props));
    for (const start of [1, 3])
      assert.deepEqual(layers.find((layer) => layer.start === start)?.target, { kind: "person", subject: "partner", region: "face" }, `partner at turn opening ${start}`);

    const preceded: IAutoMovieMotionHumanGaze.ILayer[] = layers.filter(
      (layer: IAutoMovieMotionHumanGaze.ILayer): boolean =>
        layer.start >= reply.start,
    );
    const isolated: IAutoMovieMotionHumanGaze.ILayer[] =
      requireMotionValue(AutoMovieMotionHumanConversation.gaze({ ...props, turns: [reply] }));
    assert.deepEqual(isolated.length, preceded.length, "reply layer count");
    for (const [index, expected] of isolated.entries()) {
      const observed: IAutoMovieMotionHumanGaze.ILayer = preceded[index]!;
      assert.ok(nclose(observed.start, expected.start, 1e-12), `reply layer ${index} begins at the same second`);
      assert.deepEqual(observed.with, expected.with, `reply layer ${index} recruit`);
      if (expected.target.kind === "point")
        assert.ok(observed.target.kind === "point" &&
            observed.target.frame === expected.target.frame &&
            vclose(observed.target.at, expected.target.at, 1e-12), `reply layer ${index} replays its aversion`);
      else
        assert.deepEqual(observed.target, expected.target, `reply layer ${index} replays its person target`);
    }

    for (const [axis, turns] of [
      ["turns.start", [{ ...reply, start: -0.01 }]],
      ["turns.end", [{ ...reply, end: reply.start }]],
      ["turns.anchor", [{ ...reply, start: 0, end: 2 }, reply]],
    ] as const)
      for (const plan of [
        (): ReturnType<typeof AutoMovieMotionHumanConversation.gaze> =>
          AutoMovieMotionHumanConversation.gaze({ ...props, turns }),
        (): ReturnType<typeof AutoMovieMotionHumanLook.glances> =>
          AutoMovieMotionHumanLook.glances({
            ...props,
            turns,
            partner: (): string => props.partner,
          }),
      ]) {
        const finding = readMotionFinding(plan());
        assert.deepEqual([finding.kind, finding.path], ["parameter", axis]);
      }
  });
});

/**
 * A narrow attention window includes its active predecessor, clipped by its
 * release or the next target. Simultaneous cues leave the last one active.
 *
 * Scenarios:
 *
 * 1. A window begins inside a face cue and ends in a quiet gap.
 * 2. A window crosses releases, an aversion and two simultaneous cues.
 * 3. A window starts at the simultaneous cues or ends at a new face cue.
 * 4. A final cue with no release supplies the face time after its onset.
 * 5. The look command and the conversation reader refuse nonfinite
 *    endpoints and an end at or before the start.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify active predecessors, releases, ties, and quiet gaps.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public attention share across a short ordered list of face and point targets.
 * @evidence contracts/development/testing.md#independent-expectations The face seconds are counted directly from the authored start and release instants.
 */
describe("everyday conversation share range", () => {
  test("A narrow attention window includes its active predecessor, clipped by its release or the next target", () => {
    const face: IAutoMovieMotionTarget = {
      kind: "person",
      subject: "a",
      region: "face",
    };
    const away: IAutoMovieMotionTarget = {
      kind: "point",
      at: { x: 0.5, y: 1.6, z: 1 },
      frame: "performer",
    };
    const layers: readonly IAutoMovieMotionHumanGaze.ILayer[] = [
      { target: face, start: 0.5, end: 1.5 },
      { target: away, start: 2 },
      { target: away, start: 3 },
      { target: face, start: 3, end: 3.25 },
      { target: face, start: 4 },
      { target: away, start: 5.5, end: 6 },
      { target: face, start: 10 },
    ];
    for (const [start, end, seconds] of [
      [1, 1.75, 0.5],
      [1, 4.5, 1.25],
      [3, 3.25, 0.25],
      [4.25, 5, 0.75],
      [5.5, 10, 0],
      [11, 12, 1],
    ] as const)
      assert.ok(nclose(
          requireMotionValue(AutoMovieMotionHumanConversation.share({ layers, start, end })),
          seconds / (end - start),
          1e-12,
        ), `face time from ${start} to ${end}`);

    for (const [start, end, axis] of [
      [3, 3, "end"],
      [3, 2.9, "end"],
      [3, Infinity, "end"],
      [-Infinity, 3, "start"],
    ] as const)
      for (const share of [
        AutoMovieMotionHumanConversation.share,
        AutoMovieMotionHumanLook.share,
      ]) {
        const finding = readMotionFinding(share({ layers, start, end }));
        assert.deepEqual([finding.kind, finding.path], ["parameter", axis]);
      }
  });
});

describe("everyday conversation group take", () => {
  /**
   * Authored changes of speaker and addressee direct gaze in a group take.
   *
   * Scenarios:
   * 1. A addresses B and then C in adjacent spans. B replies after a gap.
   *    At each turn's opening the speaker faces their addressee and the other
   *    two participants face the speaker. The three held glances occupy three
   *    seconds of the 3.5-second conversation window.
   * 2. The speaker's prepared requests drive public look actions. Shown head
   *    rotation changes sides at the redirect and replays after an earlier
   *    seek. Take-wide verdicts belong to the bake and the e2e template
   *    (#5009).
   */
  test("Authored changes of speaker and addressee direct gaze in a group take", async () => {
    type Group = IAutoMovieMotionHumanConversation.IGroupGaze;
    type Turn = IAutoMovieMotionHumanConversation.IGroupTurn;
    type Glance = IAutoMovieMotionHumanGaze.ILayer;

    const turns: readonly Turn[] = [
      { speaker: "a", addressee: "b", start: 0.5, end: 1.5 },
      { speaker: "a", addressee: "c", start: 1.5, end: 2.5 },
      { speaker: "b", addressee: "a", start: 3, end: 4 },
    ];
    const seeded: IAutoMovieRandom = AutoMovieEngineRandom.createRandom(
      AutoMovieEngineRandom.deriveSeed("group-conversation"),
    );
    // At this draw both role means give a dwell longer than the one-second spans.
    const props: Group = {
      subject: "a",
      participants: ["a", "b", "c"],
      turns,
      eyes: 1.6,
      random: { ...seeded, float: (): number => 0.75 },
    };
    const speaker: Glance[] = requireMotionValue(AutoMovieMotionHumanConversation.groupGaze(props));
    for (const [subject, expected] of [
      ["a", ["b", "c", "b"]],
      ["b", ["a", "a", "a"]],
      ["c", ["a", "a", "b"]],
    ] as const) {
      const glances: Glance[] =
        subject === "a"
          ? speaker
          : requireMotionValue(AutoMovieMotionHumanConversation.groupGaze({ ...props, subject }));
      assert.deepStrictEqual(glances.length, 3, `${subject}'s glance count`);
      for (const [i, glance] of glances.entries()) {
        assert.deepStrictEqual(glance.target, {
          kind: "person",
          subject: expected[i]!,
          region: "face",
        }, `${subject}'s turn ${i + 1} target`);
        assert.ok(nclose(glance.start, turns[i]!.start, 1e-12) &&
            glance.end !== undefined &&
            nclose(glance.end, turns[i]!.end, 1e-12), `${subject}'s turn ${i + 1} keeps the authored boundaries`);
      }
    }
    assert.ok(nclose(
        requireMotionValue(AutoMovieMotionHumanConversation.share({
          layers: speaker,
          start: 0.5,
          end: 4,
        })),
        3 / 3.5,
        1e-12,
      ), "the half-second gap is outside the face time");

    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const performers: IAutoMovieMotionHumanPerformer[] = [
      { subject: "a", x: 0, z: 0, yaw: 0 },
      { subject: "b", x: 1.15, z: 2.1, yaw: 180 },
      { subject: "c", x: -1.15, z: 2.1, yaw: 180 },
    ].map(({ subject, x, z, yaw }): IAutoMovieMotionHumanPerformer => ({
      subject,
      at: { x, y: 0, z },
      yaw,
      body,
      proficiency: { type: "level", level: "trained" },
    }));
    let speaking = AutoMovieMotionHumanChain.subject("a");
    let cursor: number = 0;
    for (const [i, glance] of speaker.entries()) {
      if (cursor < glance.start)
        speaking = speaking.play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: glance.start - cursor, sway: 0 },
        });
      speaking = speaking.play({
        name: "look",
        template: AutoMovieMotionHumanEveryday.look,
        params: {
          target: glance.target,
          recruit: "head",
          duration: glance.end! - glance.start,
        },
        anchor: `turn-${i}`,
      });
      cursor = glance.end!;
    }
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "show-group-conversation",
      performers,
      composition: {
        type: "parallel",
        parts: [
          speaking.node,
          ...["b", "c"].map((subject: string) =>
            AutoMovieMotionHumanChain.subject(subject).play({
              name: "stand",
              template: AutoMovieMotionHumanEveryday.stand,
              params: { hold: 4, sway: 0 },
            }).node,
          ),
        ],
      },
    });
    for (const [i, turn] of turns.entries())
      assert.ok(nclose(requireMotionValue(take.time({ of: `turn-${i}`, event: "start" })), turn.start, 1e-12), `shown turn ${i + 1} onsets on the film clock`);

    const bones: (t: number) => IAutoMovieResolvedBones = take.bones("a");
    function head(t: number): IAutoMovieQuaternion {
      return bones(t)[AutoMovieEngineBoneIndex.head]!.worldRotation;
    }
    const after: IAutoMovieQuaternion = head(2);
    const before: IAutoMovieQuaternion = head(1);
    assert.ok(AutoMovieEngineQuaternion.rotateVector(before, { x: 0, y: 0, z: 1 }).x > 0.1 &&
        AutoMovieEngineQuaternion.rotateVector(after, { x: 0, y: 0, z: 1 }).x < -0.1 &&
        qclose(head(2), after, 1e-12), "shown gaze changes sides and replays after a backward seek");
  });
});
