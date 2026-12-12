import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanSeatedTransitions,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { pickUpBottle } from "../internal/test/motions/authoring/pickUpBottle";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/** A placed successor and its public chain operation. */
interface ISuccessor {
  name: string;
  append(chain: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain;
}

/**
 * Verify handling, seating and gestures on the same last-footfall boundary.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Compose each successor via public actions and verify the resulting display for both travel gaits.
 * @evidence contracts/development/testing.md#independent-expectations The closing footfall fixes the next entry second. Both soles must bear there and the film audit must keep the existing motion bounds across the cut. Quiet continuation keeps the seat and feet fixed while moving the head less than one centimetre.
 */
test.each(["walk", "run"] as const)("%s hands off to seated, expressive and handling actions at the last footfall", async (gait: "walk" | "run") => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const subject: string = "walker";
  const at: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const to: IAutoMovieVector3 = { ...at, z: 5 };
  const performer: IAutoMovieMotionHumanPerformer = {
    subject,
    body,
    at,
    yaw: 0,
    proficiency: { type: "level", level: "trained" },
  };
  const seed: string = "last footfall successors";
  const neutral = new AutoMovieMotionHumanPerformance({
    seed,
    performers: [{ ...performer, at: to }],
    composition: { type: "sequence", parts: [] },
  });
  const shoulder: IAutoMovieVector3 = neutral.bones(subject)(0)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
  const { bottle } = pickUpBottle(body, shoulder, 0.03, "bottle", "grip");
  const seat: IAutoMovieMotionHumanSeated.ISeat = {
    at: {
      x: to.x,
      y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
      z: to.z + body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
    },
    yaw: 0,
    depth: 0.45,
  };
  const successors: readonly ISuccessor[] = [
    {
      name: "sit",
      append: (chain) => chain.play({
        name: "sit", anchor: "after", template: AutoMovieMotionHumanSeatedTransitions.sit, params: { seat },
      }),
    },
    {
      name: "gesture",
      append: (chain) => chain.play({
        name: "gesture", anchor: "after", template: AutoMovieMotionHumanEveryday.gesture,
        params: { kind: "shrug", count: 1 },
      }),
    },
    {
      name: "pickUp",
      append: (chain) => chain.play({
        name: "pickUp", anchor: "after", template: AutoMovieMotionHumanHandling.pickUp,
        params: { prop: bottle.subject, handle: "grip", hand: "right", lift: 0 },
      }),
    },
  ];
  const travel = AutoMovieMotionHumanChain.subject(subject).play<Pick<IAutoMovieMotionHumanWalkParams, "to">>({
    name: gait,
    anchor: "travel",
    template: AutoMovieMotionHumanGait[gait],
    params: { to },
  });
  for (const { name, append } of successors) {
    const composition = append(travel.until({ type: "event", event: "lastFootfall" })).node;
    const result = AutoMovieMotionHumanPerformance.prepare({
      seed,
      performers: [performer],
      props: [bottle],
      composition,
    });
    if (!result.success) assert.fail(`${gait} to ${name}: ${JSON.stringify(result.errors)}`);
    const take: AutoMovieMotionHumanPerformance = result.value;
    const segments: readonly IAutoMovieMotionHumanSegment[] = take.segments(subject);
    assert.deepEqual(segments.map(({ id }) => id), ["travel", "after"]);
    const successor: IAutoMovieMotionHumanSegment = segments[1]!;
    assert.equal(successor.entryTime, requireMotionValue(take.time({ of: "travel", event: "lastFootfall" })));
    assert.ok(successor.context.entry.feet.left.planted);
    assert.ok(successor.context.entry.feet.right.planted);
    const findings = AutoMovieMotionHumanVerdicts.read(take).findings;
    assert.deepEqual(findings.filter(({ check }) =>
      check === "turn" || check === "jump" || check === "skate" || check === "floor"
    ), [], `${gait} to ${name}`);
    if (name === "sit") {
      const bones = take.bones(subject);
      const settled: IAutoMovieResolvedBones = bones(take.end);
      const continued: IAutoMovieResolvedBones = bones(take.end + 2);
      for (const bone of ["hips", "leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[bone];
        assert.deepEqual(continued[index]!.worldPosition, settled[index]!.worldPosition);
      }
      const head: number = AutoMovieEngineBoneIndex.head;
      const movement: number = AutoMovieEngineVector3.distance(
        continued[head]!.worldPosition,
        settled[head]!.worldPosition,
      );
      assert.ok(0 < movement && movement < 0.01, `${gait} to ${name}: quiet seated movement ${movement} m`);
      assert.deepEqual(bones(take.end + 2), continued);
    }
  }
});

/**
 * @evidence contracts/development/testing.md#behavioral-verification Compose a trunk-tracking look over the public walk and approach entries and inspect their displayed bones.
 * @evidence contracts/development/testing.md#independent-expectations The lateral target turns the chest. With the same travel and seed, the added trunk track leaves both displayed feet identical at each sampled second.
 */
test("walk and approach yield the trunk while retaining their stepping feet", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const subject: string = "walker";
  const actor = AutoMovieMotionHumanChain.subject(subject);
  const to: IAutoMovieVector3 = { x: 0, y: 0, z: 5 };
  const input = {
    seed: "trunk look over travel",
    performers: [{
      subject, body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
      proficiency: { type: "level", level: "trained" } as const,
    }],
  };
  const travels: readonly AutoMovieMotionHumanChain[] = [
    actor.play({ name: "walk", template: AutoMovieMotionHumanGait.walk, params: { to } }),
    actor.play({
      name: "approach",
      template: AutoMovieMotionHumanGait.approach,
      params: { target: { kind: "point", frame: "world", at: to } },
    }),
  ];
  for (const travel of travels) {
    const plain = AutoMovieMotionHumanPerformance.prepare({ ...input, composition: travel.node });
    if (!plain.success) assert.fail(JSON.stringify(plain.errors));
    const layered = AutoMovieMotionHumanPerformance.prepare({
      ...input,
      composition: travel.over((over) => over.play({
        name: "look",
        template: AutoMovieMotionHumanEveryday.look,
        params: {
          target: { kind: "point", frame: "world", at: { x: 3, y: 1.6, z: 2 } },
          recruit: "trunk",
          duration: 1,
        },
      })).node,
    });
    if (!layered.success) assert.fail(JSON.stringify(layered.errors));
    assert.deepEqual(layered.value.overlays(subject).map(({ name }) => name), ["look"]);
    const baseline = plain.value.bones(subject);
    const shown = layered.value.bones(subject);
    let turned: number = 0;
    for (const t of [0.4, 0.65, 0.9]) {
      const original: IAutoMovieResolvedBones = baseline(t);
      const display: IAutoMovieResolvedBones = shown(t);
      for (const side of ["leftFoot", "rightFoot"] as const)
        assert.deepEqual(display[AutoMovieEngineBoneIndex[side]], original[AutoMovieEngineBoneIndex[side]]);
      const chest: number = AutoMovieEngineBoneIndex.chest;
      turned = Math.max(turned, AutoMovieEngineQuaternion.angle(display[chest]!.worldRotation, original[chest]!.worldRotation));
    }
    assert.ok(turned > 0, "the trunk itself turns toward the overlay's target");
  }
});
