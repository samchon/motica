import type {
  IAutoMovieComposition,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCue,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanExchange,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanGrammar,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanSecondary,
} from "@automovie/motions";
import { TestValidator } from "@nestia/e2e";
import assert from "node:assert/strict";

import { sdkAssertTake } from "./internal/sdkAssertTake";
import { sdkBody } from "./internal/sdkBody";

/**
 * An SDK consumer composes shipped motions with the grammar's operators
 * through the package entries alone.
 *
 * Scenarios:
 *
 * 1. The grammar lists the operators as data: sequence, cut, overlay, layer,
 *    parallel, mutual and sync.
 * 2. Two performers face each other 1.3 m apart. `a` stands, is cut at half
 *    its stand (`until`), walks to 0.5 m and stands with palms together laid
 *    over that stand (`over`); `b` stands with its start synced to the third
 *    beat of a 90 bpm score (`sync`); both chains play at once (`with`) and
 *    then play the offer and refusal of a handshake at the same time
 *    (`together`). `a` breathes through the whole film (`layers`). The cut
 *    lasts half a second, `b` starts on the beat, the gesture rides `a`'s last
 *    stand, and the final handshake roles share a start and `ready` cue.
 * 3. Every pose read at 30 fps is the same in forward, reverse and shuffled
 *    order, the shipped verdict report is clean, and the real-time ratio is
 *    printed.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the operators, the actions and their expected placement.
 * @evidence contracts/development/testing.md#behavioral-verification The public chain places a cut, an overlay, a synced stand and two roles. Performance reads expose the realized spans and cue times.
 * @evidence contracts/development/testing.md#independent-expectations Half of a one-second stand is 0.5 s. The third beat starting at zero is two intervals of 60/90 s. The overlay and the paired roles must start on their respective shared boundaries.
 */
export function test_sdk_motion_compose(): void {
  TestValidator.equals(
    "the grammar names its operators",
    AutoMovieMotionHumanGrammar.operators
      .map((operator: { name: string }): string => operator.name)
      .filter((name: string): boolean =>
        ["sequence", "cut", "overlay", "layer", "parallel", "mutual", "sync"].includes(name),
      ),
    ["sequence", "cut", "overlay", "layer", "parallel", "mutual", "sync"],
  );

  const a: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("a")
    .play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 1 },
      anchor: "wait",
    })
    .until({ type: "share", ratio: 0.5 })
    .play({
      name: "walk",
      template: AutoMovieMotionHumanGait.walk,
      params: { to: { x: 0, y: 0, z: 0.5 } },
      anchor: "close",
    })
    .play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 1.5 },
      anchor: "ready",
    })
    .over(
      (overlay: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain =>
        overlay.play({
          name: "gesture",
          template: AutoMovieMotionHumanEveryday.gesture,
          params: { kind: "palmsTogether" },
          anchor: "palms",
        }),
    );
  const b: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("b")
    .play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 2 },
      anchor: "listen",
    })
    .sync({ of: "score", event: "beat", index: 2 });
  const composition: IAutoMovieComposition = {
    type: "sequence",
    parts: [
      a.with(b).node,
      AutoMovieMotionHumanChain.together<
        [
          AutoMovieMotionHumanExchange.IHandshakeParams,
          AutoMovieMotionHumanExchange.IHandshakeParams,
        ]
      >([
        {
          chain: AutoMovieMotionHumanChain.subject("a"),
          playing: {
            name: "handshake",
            template: AutoMovieMotionHumanExchange.handshake,
            params: { partner: "b", outcome: "offer" },
            anchor: "offer",
          },
        },
        {
          chain: AutoMovieMotionHumanChain.subject("b"),
          playing: {
            name: "handshake",
            template: AutoMovieMotionHumanExchange.handshake,
            params: { partner: "a", outcome: "refuse" },
            anchor: "refuse",
          },
        },
      ]).node,
    ],
  };
  const body: IAutoMovieMotionHumanBody = sdkBody("a");

  const started: number = performance.now();
  const beats: ReturnType<typeof AutoMovieMotionHumanCue.beats> =
    AutoMovieMotionHumanCue.beats({ bpm: 90, count: 16 });
  const breathing: ReturnType<typeof AutoMovieMotionHumanSecondary.breath> =
    AutoMovieMotionHumanSecondary.breath();
  if (!beats.success) assert.fail(JSON.stringify(beats));
  if (!breathing.success) assert.fail(JSON.stringify(breathing));
  const take: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance({
      seed: "sdk-compose",
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
        {
          subject: "b",
          body,
          at: { x: 0, y: 0, z: 1.3 },
          yaw: 180,
          proficiency: { type: "level", level: "amateur" },
        },
      ],
      composition,
      cues: { score: beats.value },
      layers: {
        a: [
          { type: "wholeFilm", layer: breathing.value },
        ],
      },
    });
  const prepared: number = performance.now() - started;
  const left: readonly IAutoMovieMotionHumanSegment[] = take.segments("a");
  const right: readonly IAutoMovieMotionHumanSegment[] = take.segments("b");
  const wait: IAutoMovieMotionHumanSegment | undefined = left[0];
  const ready: IAutoMovieMotionHumanSegment | undefined = left.at(-2);
  const listen: IAutoMovieMotionHumanSegment | undefined = right[0];
  const overlays: readonly IAutoMovieMotionHumanSegment.IOverlay[] =
    take.overlays("a");
  const gesture: IAutoMovieMotionHumanSegment.IOverlay | undefined = overlays[0];
  const offer: IAutoMovieMotionHumanSegment | undefined = left.at(-1);
  const refusal: IAutoMovieMotionHumanSegment | undefined = right.at(-1);
  const tolerance: number = 1e-6;
  TestValidator.predicate(
    "each performer ends on a handshake role starting when both chains finish",
    offer?.name === "handshake" &&
      refusal?.name === "handshake" &&
      ready?.id === "ready" &&
      listen?.id === "listen" &&
      gesture?.id === "palms" &&
      Math.abs(offer.entryTime - refusal.entryTime) < tolerance &&
      Math.abs(offer.entryTime - Math.max(ready.end, listen.end, gesture.end)) <
        tolerance,
  );
  const offeredCue: ReturnType<typeof take.time> = take.time({
    of: "offer",
    event: "ready",
  });
  if (!offeredCue.success) assert.fail(JSON.stringify(offeredCue));
  const offered: number = offeredCue.value;
  const declinedCue: ReturnType<typeof take.time> = take.time({
    of: "refuse",
    event: "ready",
  });
  if (!declinedCue.success) assert.fail(JSON.stringify(declinedCue));
  const declined: number = declinedCue.value;
  TestValidator.predicate(
    "the handshake roles share their ready cue",
    Math.abs(offered - declined) < tolerance,
  );
  TestValidator.predicate(
    "the cut ends the first stand after half a second",
    wait?.id === "wait" &&
      Math.abs(wait.end - wait.entryTime - 0.5) < tolerance,
  );
  const beatCue: ReturnType<typeof take.time> = take.time({
    of: "score",
    event: "beat",
    index: 2,
  });
  if (!beatCue.success) assert.fail(JSON.stringify(beatCue));
  const beat: number = beatCue.value;
  TestValidator.predicate(
    `b's synced stand starts on the third beat at ${beat} s: ${listen?.entryTime} s`,
    listen?.id === "listen" &&
      Math.abs(beat - (2 * 60) / 90) < tolerance &&
      Math.abs(listen.entryTime - beat) < tolerance,
  );
  TestValidator.equals(
    "a plays a single gesture overlay",
    overlays.map(({ name }) => name),
    ["gesture"],
  );
  TestValidator.predicate(
    "the gesture starts with a's final stand",
    ready?.id === "ready" &&
      gesture !== undefined &&
      Math.abs(gesture.entryTime - ready.entryTime) < tolerance,
  );
  sdkAssertTake(
    "until, over, sync, with, together and a layer",
    take,
    prepared,
  );
}
