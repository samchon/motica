import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanKick,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanGuard,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanStrike,
} from "../index";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";

/** The leg segments, each from its bone's joint to the next one down. */
const SEGMENTS = ["UpperLeg", "LowerLeg", "Foot"] as const;

/** The joint each leg segment ends at. */
const NEXT: Record<(typeof SEGMENTS)[number], "LowerLeg" | "Foot" | "Toes"> = {
  UpperLeg: "LowerLeg",
  LowerLeg: "Foot",
  Foot: "Toes",
};

/** A bone's world joint. */
function joint(bones: IAutoMovieResolvedBones, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
  const { x, y, z } = bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
  return { x, y, z };
}

/** The distance from a point to the segment between two others. */
function toSegment(p: IAutoMovieVector3, a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  const ab: IAutoMovieVector3 = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const ap: IAutoMovieVector3 = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z };
  const along: number = Math.min(
    1,
    Math.max(0, (ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / (ab.x * ab.x + ab.y * ab.y + ab.z * ab.z)),
  );
  return Math.hypot(ap.x - along * ab.x, ap.y - along * ab.y, ap.z - along * ab.z);
}

/** The leg segment of either side nearest a point. */
function nearest(bones: IAutoMovieResolvedBones, p: IAutoMovieVector3): AutoMovieHumanoidBone {
  const segments: { bone: AutoMovieHumanoidBone; distance: number }[] = (["left", "right"] as const).flatMap(
    (side: AutoMovieHumanSide) =>
      SEGMENTS.map((segment: (typeof SEGMENTS)[number]) => ({
        bone: `${side}${segment}` as const,
        distance: toSegment(p, joint(bones, `${side}${segment}`), joint(bones, `${side}${NEXT[segment]}`)),
      })),
  );
  return segments.reduce((a, b) => (b.distance < a.distance ? b : a)).bone;
}

describe("AutoMovieMotionHumanStrike.kick", () => {
  /**
   * Plan a round kick and a push kick at a mark on a bag at waist height.
   *
   * Scenarios:
   *
   * 1. A round kick with no leg strikes a bag 0.8 m ahead with the rear leg's
   *    lower shin, a push kick with no leg one at the leg's length ahead of the
   *    hips, where it extends, with the lead foot: at `impact` that segment is
   *    the leg segment nearest the mark. A kick landing on a bag offers no weapon
   *    to the performance, which `AutoMovieMotionHumanWeapon.strike` offers
   *    for a `stop` alone. The round kick's support foot turns on its ball,
   *    its ankle raised above its plant by more than the film's site
   *    tolerance at `impact` and back within it by the end. Each publishes `launch`,
   *    `chamber`, `impact` and `recovered` in that order, decides at
   *    `impact`, and keeps the chamber at 0.66 of the delivery (Gavagan and
   *    Sayers 2017: 0.074 s preparation plus 14 % of the 1.02 s execution,
   *    over the preparation plus 25 %).
   * 2. A kick at a target of kind `none` drives to a virtual opponent at the
   *    leg's range and names its decisive instant `extended`.
   * 3. A kick lands (`contact`) when no accuracy is asked, passes the mark
   *    (`passed`) for `miss`, and meets it (`contact`) for `graze`.
   * 4. A feint past the chamber refuses `parameter` on `feint`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the striking bones, the event order, the chamber share, the accuracy outcomes and the refusal axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public template is called on an in-memory standing entry and its plan is read.
   * @evidence contracts/development/testing.md#independent-expectations The sides come from the public stance reader, the striking segment from the displayed joints at `impact`, and the chamber share from the cited execution times.
   */
  test("plans the round and push kicks on their striking legs, honours the accuracy and refuses a late feint", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    // A bag standing `z` ahead with a mark at waist height (0.55 of stature).
    const bag = (z: number): IAutoMovieMotionHumanProp => ({
      subject: "bag",
      frame: { position: { x: 0, y: 0, z }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      points: {
        mark: {
          point: { x: 0, y: 0.55 * body.measure.stature, z: 0 },
          normal: { x: 0, y: 0, z: -1 },
        },
      },
    });
    const at: IAutoMovieMotionHumanKick.IParams["at"] = { kind: "prop", subject: "bag", point: "mark" };
    const round: IAutoMovieMotionHumanKick.IParams = { technique: "round", at };
    const kicking = (z: number): IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKick.IParams> =>
      motionActionContext(body, round, { props: [bag(z)] });
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKick.IParams> = kicking(0.8);
    const stance: IAutoMovieMotionHumanGuard.IStance =
      AutoMovieMotionHumanGuard.stance(context);
    // The hips' depth ahead of the standing root, read off the displayed entry.
    const hips: number = joint(
      motionActionContext.prepareDisplay(body)(context.entry.posture).bones,
      `${stance.lead}UpperLeg`,
    ).z;
    const chamber: number = (0.074 + 0.14 * 1.02) / (0.074 + 0.25 * 1.02);
    // The round kick's shin meets a bag 0.8 m ahead; the push kick's ball of
    // the foot meets one where the leg extends, its length (thigh and shank)
    // ahead of the hips.
    for (const [technique, bone, z] of [
      ["round", `${stance.rear}LowerLeg`, 0.8],
      ["push", `${stance.lead}Foot`, hips + body.measure.thigh + body.measure.shank],
    ] as const) {
      const kicked: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKick.IParams> = kicking(z);
      // The mark in the world: the bag's place plus the mark's height.
      const mark: IAutoMovieVector3 = { x: 0, y: 0.55 * body.measure.stature, z };
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanStrike.kick({
        ...kicked,
        params: { technique, at },
      }));
      const time = (name: string): number =>
        motion.events.find((event: IAutoMovieMotionEvent) => event.name === name)!.time;
      assert.equal(motion.decisive, "impact");
      assert.ok(
        time("launch") < time("chamber") &&
          time("chamber") < time("impact") &&
          time("impact") < time("recovered"),
        `${technique}: launch ${time("launch")}, chamber ${time("chamber")}, impact ${time("impact")}, recovered ${time("recovered")}`,
      );
      const share: number =
        (time("chamber") - time("launch")) / (time("impact") - time("launch"));
      assert.ok(Math.abs(share - chamber) < 1e-6, `${technique}: chamber at ${share} of the delivery`);
      const read = AutoMovieMotionHumanEvaluator.prepareRead(kicked.body, motion);
      const display = motionActionContext.prepareDisplay(kicked.body);
      const bones: IAutoMovieResolvedBones = display(
        read(time("impact"), [], undefined, kicked.entry.posture),
      ).bones;
      assert.equal(nearest(bones, mark), bone, `${technique} strikes with ${bone}`);
      assert.deepStrictEqual(motion.weapons, [], `${technique} lands on the bag and offers no weapon`);
      if (technique === "round") {
        // The support foot turns on its ball with the heel raised through the
        // delivery, and sets the heel down again by the end.
        const support = `${stance.lead}Foot` as const;
        const ankle = (t: number): number =>
          joint(display(read(t, [], undefined, kicked.entry.posture)).bones, support).y;
        const planted: number = ankle(0);
        assert.ok(
          joint(bones, support).y - planted > AutoMovieEngineFilmTolerance.SITE,
          `the support heel is raised at impact: the ankle ${(joint(bones, support).y - planted).toFixed(4)} m above its plant`,
        );
        assert.ok(
          Math.abs(ankle(motion.end) - planted) <= AutoMovieEngineFilmTolerance.SITE,
          `the support heel is down by the end: the ankle ${(ankle(motion.end) - planted).toFixed(4)} m off its plant`,
        );
      }
    }
    const names = (params: IAutoMovieMotionHumanKick.IParams): string[] =>
      requireMotionValue(AutoMovieMotionHumanStrike.kick({ ...context, params })).events.map(
        (event: IAutoMovieMotionEvent) => event.name,
      );
    assert.ok(names({ technique: "round", at: { kind: "none" } }).includes("extended"), "a kick at nobody extends");
    for (const [accuracy, event, absent] of [
      [undefined, "contact", "passed"],
      ["miss", "passed", "contact"],
      ["graze", "contact", "passed"],
    ] as const) {
      const shown: string[] = names({
        technique: "round",
        at,
        ...(accuracy === undefined ? {} : { accuracy }),
      });
      assert.ok(
        shown.includes(event) && !shown.includes(absent),
        `accuracy ${accuracy ?? "absent"}: ${shown.join(", ")}`,
      );
    }
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanStrike.kick({
          ...context,
          params: { technique: "round", at, feint: 0.9 },
        }),
    );
    assert.deepStrictEqual([refusal?.kind, refusal?.axis], ["parameter", "feint"]);
  });

  /**
   * Redirect a middle round kick into a higher one before its chamber key.
   *
   * Scenarios:
   *
   * 1. A round kick with no leg at a waist-high point 0.8 m ahead, cut at
   *    0.15 of its duration, redirects into a round kick at a chest-high
   *    point: the redirect strikes with the lower shin of the rear leg the
   *    first kick lifted, though that leg enters chambered and nearer the
   *    point than the support.
   * 2. The same redirect naming the `lead` leg refuses `parameter` on `leg`:
   *    a redirect drives on with the leg already lifted.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the cut share, the striking segment and the refusal axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public template plays twice in a performance cut by share, and the displayed bones are read at the redirect's impact.
   * @evidence contracts/development/testing.md#independent-expectations The striking leg comes from the public stance reader on the first kick's entry, and the segment from the displayed joints.
   */
  test("drives a redirected kick on with the leg its interrupted kick lifted and refuses the other leg", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const point = (share: number): IAutoMovieMotionHumanKick.IParams["at"] => ({
      kind: "point",
      at: { x: 0, y: share * body.measure.stature, z: 0.8 },
      frame: "world",
    });
    const perform = (leg?: IAutoMovieMotionHumanKick.Leg): AutoMovieMotionHumanPerformance =>
      new AutoMovieMotionHumanPerformance({
        seed: "redirect",
        performers: [{
          subject: "k",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        }],
        composition: AutoMovieMotionHumanChain.subject("k")
          .play({
            name: "kick",
            template: AutoMovieMotionHumanStrike.kick,
            params: { technique: "round", at: point(0.55) },
          })
          .until({ type: "share", ratio: 0.15 })
          .play({
            name: "kick",
            template: AutoMovieMotionHumanStrike.kick,
            params: { technique: "round", at: point(0.7), ...(leg === undefined ? {} : { leg }) },
          }).node,
      });
    const take: AutoMovieMotionHumanPerformance = perform();
    const [middle, high]: readonly IAutoMovieMotionHumanSegment[] = take.segments("k");
    const rear: AutoMovieHumanSide = AutoMovieMotionHumanGuard.stance(middle!.context).rear;
    const impact: number =
      high!.offset + high!.motion.events.find((event: IAutoMovieMotionEvent) => event.name === "impact")!.time;
    assert.equal(
      nearest(take.bones("k")(impact), { x: 0, y: 0.7 * body.measure.stature, z: 0.8 }),
      `${rear}LowerLeg`,
      "the redirect strikes with the leg the first kick lifted",
    );
    const refusal = perform("lead").errors[0];
    assert.deepStrictEqual([refusal?.kind, refusal?.axis], ["parameter", "leg"]);
  });
});
