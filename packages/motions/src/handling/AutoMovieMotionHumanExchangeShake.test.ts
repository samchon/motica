import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSegment,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanExchange,
  AutoMovieMotionHumanPerformance,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";

describe("AutoMovieMotionHumanExchange.handshake shake", () => {
  /**
   * Two partners clasp, pump and release on one clock.
   *
   * Scenarios:
   *
   * 1. Both roles publish `ready`, `clasp`, `gripClosed`, `relax`, `shakeEnd`
   *    and `release`, each at the same film second on both.
   * 2. Midway through the hold the two right palms lie within 4 cm of each
   *    other, clasped.
   * 3. Over the hold the right wrist rises and falls through more than the
   *    meeting's 25 mm amplitude and peaks once per pump: three peaks for
   *    `count: 3`, the first low under the envelope's rise.
   * 4. Each hand ends within 5 mm of where it entered.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the shared cues, the clasp, the pump count and the return.
   * @evidence contracts/development/testing.md#behavioral-verification The public template plays both partners in a performance and the displayed bones are read by film second.
   * @evidence contracts/development/testing.md#independent-expectations The pump count is the authored one; the amplitude is the handshake meeting's published 25 mm.
   */
  test("clasps, pumps and releases on one clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const take: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "shake",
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
            chain: AutoMovieMotionHumanChain.subject("a"),
            playing: {
              name: "handshake",
              template: AutoMovieMotionHumanExchange.handshake,
              params: { partner: "b", count: 3 },
            },
          },
          {
            chain: AutoMovieMotionHumanChain.subject("b"),
            playing: {
              name: "handshake",
              template: AutoMovieMotionHumanExchange.handshake,
              params: { partner: "a", count: 3 },
            },
          },
        ]).node,
      });
    const segments: readonly IAutoMovieMotionHumanSegment[] = ["a", "b"].map(
      (subject: string): IAutoMovieMotionHumanSegment => take.segments(subject)[0]!,
    );
    const at = (segment: IAutoMovieMotionHumanSegment, name: string): number =>
      segment.offset + segment.motion.events.find((event) => event.name === name)!.time;
    for (const name of ["ready", "clasp", "gripClosed", "relax", "shakeEnd", "release"])
      assert.ok(
        nclose(at(segments[0]!, name), at(segments[1]!, name), 1e-9),
        `${name} shared`,
      );
    const ready: number = at(segments[0]!, "ready");
    const relax: number = at(segments[0]!, "relax");
    assert.ok(relax > ready);

    const palm = (subject: string) => {
      const bones = take.bones(subject);
      return (t: number): IAutoMovieVector3 => {
        const wrist = bones(t)[AutoMovieEngineBoneIndex.rightHand]!;
        return AutoMovieEngineRigidTransform.preparePoint({
          position: wrist.worldPosition,
          rotation: wrist.worldRotation,
        })(body.surfaces.sockets.palmRight.point);
      };
    };
    const palmA = palm("a");
    const palmB = palm("b");
    const middle: number = (ready + relax) / 2;
    assert.ok(
      AutoMovieEngineVector3.distance(palmA(middle), palmB(middle)) < 0.04,
      `palms clasped: ${AutoMovieEngineVector3.distance(palmA(middle), palmB(middle))} m`,
    );

    const wrist = (t: number): number =>
      take.bones("a")(t)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition.y;
    const samples: number[] = [];
    for (let k = 0; k <= 240; ++k) samples.push(wrist(ready + ((relax - ready) * k) / 240));
    assert.ok(
      Math.max(...samples) - Math.min(...samples) > 0.025,
      `pump range ${Math.max(...samples) - Math.min(...samples)} m`,
    );
    // Strict on both sides: the centred pump's last half-cycle climbs back to
    // the clasp line the hold then keeps, and a lax right side would count
    // that join as a fourth peak.
    let peaks: number = 0;
    for (let k = 1; k < samples.length - 1; ++k)
      if (samples[k]! > samples[k - 1]! && samples[k]! > samples[k + 1]!) ++peaks;
    assert.equal(peaks, 3);

    for (const segment of segments) {
      const hand = palm(segment.context.subject);
      assert.ok(
        AutoMovieEngineVector3.distance(hand(segment.entryTime), hand(segment.end)) < 0.005,
        `${segment.context.subject} returns its hand`,
      );
    }
  });
});
