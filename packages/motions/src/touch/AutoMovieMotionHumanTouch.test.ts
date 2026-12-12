import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanTouch,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  AutoMovieArchetypeBag,
  AutoMovieArchetypeBar,
} from "@automovie/archetypes";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanTouch,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieScheduleCue,
  IAutoMovieScheduleEntry,
  IAutoMovieVector3,
} from "@automovie/interface";
import { flinch } from "../internal/human-reaction/contact-response/flinch";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/** A right fingertip touch reaches its own shoulder's nearest named patch. */
describe("touch self shoulder", () => {
  test("A right fingertip touch reaches its own shoulder's nearest named patch", async () => {
    const body = await humanFixtureBody("m-average");
    const regions = [
      "forehead",
      "sternum",
      "shoulderLeft",
      "shoulderRight",
    ] as const;
    const radius = 0.06;
    let chain = AutoMovieMotionHumanChain.subject("a").play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 0.3 },
    });
    for (const region of regions)
      chain = chain.play({
        name: "touch",
        template: AutoMovieMotionHumanTouch.touch,
        params: {
          target: { kind: "self", region },
          hand: "right",
          kind: "hold",
          effector: "fingertips",
          hold: 0.15,
          site: { rule: "reach", within: radius },
        },
      });
    const take = new AutoMovieMotionHumanPerformance({
      seed: "ritual-latin",
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [],
      composition: chain.node,
    });
    const touches = take.segments("a").filter(({ name }) => name === "touch");
    assert.equal(touches.length, regions.length);
    const touch = touches.at(-1)!;
    const ready = touch.motion.events.find(({ name }) => name === "ready")?.time;
    const relax = touch.motion.events.find(({ name }) => name === "relax")?.time;
    assert.ok(ready !== undefined && relax !== undefined && ready < relax);

    const film: number = touch.offset + (ready + relax) / 2;
    const shown = take.pose("a")(film);
    const shoulder = body.surfaces.regions.shoulderRight;
    const bones = body.poseResolution
      .prepareBones([shoulder.bone, "rightUpperArm"])
      .map(shown);
    const resolve =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        shoulder,
      );
    const { point, normal } = resolve(
      bones[AutoMovieEngineBoneIndex[shoulder.bone]]!,
    );
    const arm = bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const toward = AutoMovieEngineVector3.subtract(arm, point);
    const along = AutoMovieEngineVector3.addScaled(
      toward,
      normal,
      -AutoMovieEngineVector3.dot(toward, normal),
    );
    const distance = AutoMovieEngineVector3.length(along);
    const contact = distance > radius
      ? AutoMovieEngineVector3.addScaled(point, along, radius / distance)
      : AutoMovieEngineVector3.add(point, along);
    const fingertip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    )(shown);
    const gap = AutoMovieEngineVector3.distance(fingertip.point, contact);
    assert.ok(
      gap <= 0.01,
      `the displayed fingertip misses the right shoulder by ${(gap * 1000).toFixed(1)} mm at ${film.toFixed(3)} s. Fingertip ${JSON.stringify(fingertip.point)}, patch ${JSON.stringify(contact)}`,
    );
  });
});

/**
 * A self touch that names no hand picks it by the region (#4869).
 *
 * 1. A palm held on the forehead is the dominant hand's: a right-hander's
 *    right palm and a left-hander's left palm lie within 10 mm of the
 *    forehead at the hold's middle, the other palm a hand length or more
 *    from it.
 * 2. A palm held on the left forearm is the right hand's, and the left
 *    forearm is presented to it: at the hold's middle the forearm's middle
 *    lies more than half a forearm ahead of the hips, and the right palm
 *    within 10 mm of it.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the region, the dominance, the hand each picks, the presented arm and the instant read.
 * @evidence contracts/development/testing.md#behavioral-verification Drives the public Chain and Performance from a standing body and measures only the displayed palms against the body's own surface regions.
 * @evidence contracts/development/testing.md#independent-expectations The hand follows from the stated dominance and the region's side, the 10 mm reach from the hold's contact, and the presented forearm's place from the body's own forearm length, not from the plan.
 */
describe("touch self hand by region", () => {
  async function held(
    region: "forehead" | "forearmLeft",
    hand: "left" | "right",
  ): Promise<{
    body: IAutoMovieMotionHumanBody;
    shown: ReturnType<AutoMovieMotionHumanPerformance["pose"]>;
    film: number;
  }> {
    const body = await humanFixtureBody("m-average");
    const take = new AutoMovieMotionHumanPerformance({
      seed: "self-hand",
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          dominance: { hand },
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [],
      composition: AutoMovieMotionHumanChain.subject("a")
        .play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: 0.3 },
        })
        .play({
          name: "touch",
          template: AutoMovieMotionHumanTouch.touch,
          params: { target: { kind: "self", region }, kind: "hold", hold: 0.4 },
        }).node,
    });
    const touch = take.segments("a").find(({ name }) => name === "touch")!;
    const at = (name: string): number =>
      touch.motion.events.find((event) => event.name === name)!.time;
    return {
      body,
      shown: take.pose("a"),
      film: touch.offset + (at("ready") + at("relax")) / 2,
    };
  }
  function surface(
    body: IAutoMovieMotionHumanBody,
    region: "forehead" | "forearmLeft",
    pose: IAutoMoviePose,
  ): IAutoMovieVector3 {
    const frame = body.surfaces.regions[region];
    const bones = body.poseResolution.prepareBones([frame.bone]).map(pose);
    return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
      frame,
    )(bones[AutoMovieEngineBoneIndex[frame.bone]]!).point;
  }
  function palm(
    body: IAutoMovieMotionHumanBody,
    side: "left" | "right",
    pose: IAutoMoviePose,
  ): IAutoMovieVector3 {
    return AutoMovieMotionHumanHandFrame.prepareOfPose(body, side, "palm")(pose)
      .point;
  }

  test("A forehead hold is the dominant hand's", async () => {
    for (const hand of ["right", "left"] as const) {
      const { body, shown, film } = await held("forehead", hand);
      const pose = shown(film);
      const forehead = surface(body, "forehead", pose);
      const other = hand === "right" ? "left" : "right";
      const on = AutoMovieEngineVector3.distance(palm(body, hand, pose), forehead);
      const off = AutoMovieEngineVector3.distance(palm(body, other, pose), forehead);
      assert.ok(
        on <= 0.01,
        `a ${hand}-hander's ${hand} palm is ${(on * 1000).toFixed(1)} mm off the forehead at ${film.toFixed(3)} s`,
      );
      assert.ok(
        off >= body.measure.hand,
        `a ${hand}-hander's ${other} palm is ${(off * 1000).toFixed(1)} mm from the forehead at ${film.toFixed(3)} s`,
      );
    }
  });

  test("A forearm hold presents the forearm to the other hand", async () => {
    const { body, shown, film } = await held("forearmLeft", "right");
    const pose = shown(film);
    const forearm = surface(body, "forearmLeft", pose);
    const hips = body.rest[AutoMovieEngineBoneIndex.hips]!;
    assert.ok(
      forearm.z - hips.z > body.measure.forearm / 2,
      `the left forearm's middle is ${((forearm.z - hips.z) * 1000).toFixed(1)} mm ahead of the hips at ${film.toFixed(3)} s`,
    );
    const gap = AutoMovieEngineVector3.distance(palm(body, "right", pose), forearm);
    assert.ok(
      gap <= 0.01,
      `the right palm is ${(gap * 1000).toFixed(1)} mm off the left forearm at ${film.toFixed(3)} s`,
    );
  });
});

describe("perform meeting later arrival", () => {
  /**
   * Two partners of a meeting who set out at different seconds meet when the
   * later one arrives: the performance places each partner's earlier actions
   * before the meeting is planned, so the contact waits for the slower arrival
   * instead of falling before the later partner has even started.
   *
   * Two average men stand 0.6 m apart facing each other. The first stands 0.3 s
   * and the second 2 s, then each bumps fists with the other (`highFive` with
   * `kind: "fist"`), the first declared first, so it is planned first.
   *
   * Scenarios:
   *
   * 1. The take plays: neither fist bump is refused.
   * 2. Both fist bumps share one `meet` second (to 1 ns).
   * 3. That second lies after the second performer's fist bump starts, by more than
   *    0.1 s, the time a fist takes to come up to the contact.
   */
  test("Two partners of a meeting who set out at different seconds meet when the later one arrives: the performance places each partner's earlier actions before the meeting is planned, so the contact waits for the slower arrival instead of falling before the later partner has even started", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const a = AutoMovieMotionHumanChain.subject("a")
      .play({ name: "stand", template: AutoMovieMotionHumanEveryday.stand, params: { hold: 0.3 } })
      .play({ name: "highFive", template: AutoMovieMotionHumanTouch.highFive, params: { partner: "b", kind: "fist" } });
    const b = AutoMovieMotionHumanChain.subject("b")
      .play({ name: "stand", template: AutoMovieMotionHumanEveryday.stand, params: { hold: 2 } })
      .play({ name: "highFive", template: AutoMovieMotionHumanTouch.highFive, params: { partner: "a", kind: "fist" } });

    // 1. It plays.
    const performance: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "meeting-later-arrival",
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
            at: { x: 0, y: 0, z: 0.6 },
            yaw: 180,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [],
        composition: a.with(b).node,
      });
    assert.ok(performance.end > 2, "the take plays");

    function bump(subject: string): { start: number; meet: number } {
      const segment: IAutoMovieMotionHumanSegment | undefined = performance
        .segments(subject)
        .find(
          (s: IAutoMovieMotionHumanSegment): boolean => s.name === "highFive",
        );
      if (segment === undefined) throw new Error(`no fist bump for ${subject}`);
      const meet: IAutoMovieMotionEvent | undefined = segment.motion.events.find(
        (e: IAutoMovieMotionEvent): boolean => e.name === "meet",
      );
      if (meet === undefined) throw new Error(`no meet for ${subject}`);
      return {
        start: segment.entryTime,
        meet: segment.offset + meet.time,
      };
    }
    const first = bump("a");
    const second = bump("b");

    // 2. One shared contact second.
    assert.ok(Math.abs(first.meet - second.meet) <= 1e-9, "both fists meet at one second");

    // 3. The contact waits for the later partner.
    assert.ok(second.meet > second.start + 0.1, "the contact falls after the later partner sets out");
  });
});

describe("touch partner takes", () => {
  /* Two m-average partners facing each other, `a` acting and `b` standing. */
  function stage(
    body: IAutoMovieMotionHumanBody,
    seed: string,
    acting: AutoMovieMotionHumanChain,
  ): AutoMovieMotionHumanPerformance {
    return new AutoMovieMotionHumanPerformance({
      seed: `touch-partner-${seed}`,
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
          at: { x: 0, y: 0, z: 0.45 },
          yaw: 180,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [],
      composition: acting.with(
        AutoMovieMotionHumanChain.subject("b").play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: 4 },
        }),
      ).node,
    });
  }

  /* `a`'s scheduled action of a capability. */
  function entryOf(
    take: AutoMovieMotionHumanPerformance,
    capability: string,
  ): IAutoMovieScheduleEntry {
    const entry: IAutoMovieScheduleEntry | undefined = take.schedule.entries.find(
      (e: IAutoMovieScheduleEntry): boolean =>
        e.subject === "a" && e.intent.capability === capability,
    );
    assert.ok(entry !== undefined,
      `a ${capability} is scheduled. Findings: ${JSON.stringify(take.errors)}`);
    return entry;
  }

  /* `ready` comes before `relax`, with a hold between them. */
  function ordered(entry: IAutoMovieScheduleEntry): number {
    const at = (name: string): number | undefined =>
      entry.events?.find((e: IAutoMovieScheduleCue): boolean => e.name === name)
        ?.time;
    const ready: number | undefined = at("ready");
    const relax: number | undefined = at("relax");
    assert.ok(ready !== undefined && relax !== undefined && ready < relax, `${entry.intent.capability} arrives before it leaves`);
    return (ready! + relax!) / 2;
  }

  /* `a`'s 0.4 s stand before acting. */
  const approach: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
    "a",
  ).play({
    name: "stand",
    template: AutoMovieMotionHumanEveryday.stand,
    params: { hold: 0.4 },
  });

  /**
   * A cheek kiss between two standing partners, staged through the public chain.
   *
   * Two m-average performers face each other 0.45 m apart after a 0.4 s stand.
   * `a` kisses `b`'s right cheek: the kiss publishes `ready` (the lips
   * arrive) before `relax` (they leave), and the displayed lips reach the
   * cheek within 5 mm during the hold. Take-wide verdicts belong to the bake
   * and the e2e template (#5009).
   */
  test("A cheek kiss between two standing partners, staged through the public chain", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const kissed: AutoMovieMotionHumanPerformance = stage(
      body,
      "kiss",
      approach.play({
        name: "kiss",
        template: AutoMovieMotionHumanTouch.kiss,
        params: { partner: "b", region: "cheekRight" },
      }),
    );
    const held: number = ordered(entryOf(kissed, "kiss"));
    const { mouth, cheekRight } = body.surfaces.regions;
    const mouthBone: IAutoMovieResolvedBone = kissed
      .preparePerformer("a")
      .prepareBones([mouth.bone])(held)[AutoMovieEngineBoneIndex[mouth.bone]]!;
    const cheekBone: IAutoMovieResolvedBone = kissed
      .preparePerformer("b")
      .prepareBones([cheekRight.bone])(held)[AutoMovieEngineBoneIndex[cheekRight.bone]]!;
    const separation: number = AutoMovieEngineVector3.distance(
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(mouth)(
        mouthBone,
      ),
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(cheekRight)(
        cheekBone,
      ),
    );
    assert.ok(separation <= AutoMovieEngineFilmTolerance.SITE, `the displayed lips reach the cheek at ${held.toFixed(3)} s (${(separation * 1000).toFixed(1)} mm)`);
  });

  /**
   * A shoulder pat between two standing partners, staged through the public chain.
   *
   * `a` pats `b`'s left shoulder: the touch publishes `ready` before
   * `relax`. Take-wide verdicts belong to the bake and the e2e template
   * (#5009).
   */
  test("A shoulder pat between two standing partners, staged through the public chain", { timeout: 300_000 }, async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const patted: AutoMovieMotionHumanPerformance = stage(
      body,
      "touch",
      approach.play({
        name: "touch",
        template: AutoMovieMotionHumanTouch.touch,
        params: {
          target: { kind: "person", subject: "b", region: "shoulderLeft" },
          kind: "pat",
        },
      }),
    );
    ordered(entryOf(patted, "touch"));
  });
});

describe("touch hold rail", () => {
  /**
   * A touch's hold of a rail takes it as a grip does: the hand closes its digits
   * on the bar's surface instead of resting flat on it, and leaves the rail where
   * it stands.
   *
   * Scenarios, on an m-average performer standing at the origin facing +Z before
   * the stock rail (`AutoMovieArchetypeBar`, kind `rail`) fixed 0.35 m ahead,
   * holding its `bar` with the right hand for 0.6 s:
   *
   * 1. Midway through the hold, the index, middle and ring fingers' distal joints
   *    lie within the bar's radius and a quarter of the hand's breadth (a
   *    finger's thickness) of its axis: the digits are closed on it.
   * 2. The hold declares one right-hand grip window on the rail that does not carry
   *    it, and the rail keeps its placement through the hold.
   */
  test("A touch's hold of a rail takes it as a grip does: the hand closes its digits on the bar's surface instead of resting flat on it, and leaves the rail where it stands", async () => {
    const body = await humanFixtureBody("m-average");
    const rail = requireArchetypeFixture(AutoMovieArchetypeBar.create({ kind: "rail" }));
    const bar: IAutoMovieAffordance = rail.affordance("bar");
    const at: IAutoMovieVector3 = { x: 0, y: 0, z: 0.35 };
    const film: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "hold rail",
        performers: [
          {
            subject: "actor",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [
          AutoMovieMotionHumanObject.prop("rail", rail, {
            at,
            yaw: 0,
            fixed: true,
          }),
        ],
        composition: AutoMovieMotionHumanChain.subject("actor")
          .play({
            name: "stand",
            template: AutoMovieMotionHumanEveryday.stand,
            params: { hold: 0.3 },
          })
          .play({
            name: "touch",
            anchor: "hold",
            template: AutoMovieMotionHumanTouch.touch,
            params: {
              target: { kind: "prop", subject: "rail", point: "bar" },
              kind: "hold",
              hand: "right",
              hold: 0.6,
            },
          }).node,
      });

    // 1. The digits on the bar, midway through the hold.
    const ready: number = requireMotionValue(film.time({ of: "hold", event: "ready" }));
    const relax: number = requireMotionValue(film.time({ of: "hold", event: "relax" }));
    const mid: number = (ready + relax) / 2;
    const radius: number = (bar.aperture ?? 0) / 2;
    const axis: { y: number; z: number } = {
      y: bar.frame.translation.y,
      z: at.z + bar.frame.translation.z,
    };
    const distal: AutoMovieHumanoidBone[] = [
      "rightIndexDistal",
      "rightMiddleDistal",
      "rightRingDistal",
    ];
    const bones = film.preparePerformer("actor").prepareBones(distal)(mid);
    const off: number[] = distal.map((bone: AutoMovieHumanoidBone): number => {
      const p: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      return Math.hypot(p.y - axis.y, p.z - axis.z);
    });
    const bound: number = radius + body.measure.handBreadth / 4;
    assert.ok(off.every((d: number): boolean => d <= bound), `the fingers are closed on the bar: distal joints ${off.map((d: number): string => (d * 1000).toFixed(1)).join(", ")} mm from its axis, within ${(bound * 1000).toFixed(1)} mm`);

    // 2. One grip window that does not carry the rail, which stays put.
    const windows: readonly IAutoMovieMotionHumanContactWindow[] = film
      .segments("actor")
      .flatMap((segment) => segment.motion.contacts)
      .filter(
        (window: IAutoMovieMotionHumanContactWindow): boolean =>
          window.kind === "grip",
      );
    const frame: IAutoMovieRigidTransform = film.prop("rail")(mid);
    assert.ok(windows.length === 1 &&
        windows[0]!.part === "rightHand" &&
        windows[0]!.support.kind === "prop" &&
        windows[0]!.support.subject === "rail" &&
        windows[0]!.support.carries === false &&
        Math.hypot(
          frame.position.x - at.x,
          frame.position.y - at.y,
          frame.position.z - at.z,
        ) <= 1e-12, "one right-hand grip window on the rail, not carrying it, and the rail in place");
  });
});

describe("touch observed prop", () => {
  const CONTACT: number = 0.001;

  interface ITake {
    performance: AutoMovieMotionHumanPerformance;
    tip(t: number): IAutoMovieVector3;
    wrist(t: number): IAutoMovieResolvedBone;
    gap(t: number): number;
  }

  /**
   * A hand can follow observed prop motion without redirecting its prior reach.
   *
   * Scenarios:
   *
   * 1. A static tote gives the same approach and contact in either tracking mode.
   * 2. An authored reach can anticipate the move. Observed reaches with early
   *    and late cues keep the static approach through the cue on reverse reads,
   *    sample no future prop position there, and land on the moved site.
   * 3. A cut before contact abandons it. A cut on contact preserves the contact
   *    and still refuses an unreachable site, as does the uncut action.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names both tracking modes, the stationary control, early and late motion, played contact and abandonment.
   * @evidence contracts/development/testing.md#behavioral-verification Drives public Chain and Performance with a stock tote and a stored actor. Measures the displayed fingertip and the actual tote site, including reverse time reads and real flinch cuts.
   * @evidence contracts/development/testing.md#independent-expectations The tote has authored translation of 0.06 m or 1.1 m over 0.2 s. Before its cue the observed approach matches the static take, after a successful stroke the fingertip meets the moved interior, and the distant target is beyond the arm.
   */
  test("A hand can follow observed prop motion without redirecting its prior reach", async () => {
    const body = await humanFixtureBody("m-average");
    const tote = requireArchetypeFixture(AutoMovieArchetypeBag.create({
      kind: "tote",
      width: 0.3,
      height: 0.27,
      depth: 0.15,
    }));
    const origin: IAutoMovieVector3 = { x: -0.17, y: 0.98, z: 0.34 };
    const frame = body.surfaces.regions.indexTipRight;
    const placeTip =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
        frame,
      );
    const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
    function take(
      tracking: IAutoMovieMotionHumanTouch.IParams["tracking"],
      cue?: number,
      travel: number = 0,
      cut?: "early" | "contact",
      onPropRead?: (t: number) => void,
    ): ITake {
      const reach = AutoMovieMotionHumanChain.subject("actor")
        .play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: 0.4 },
        })
        .play({
          name: "touch",
          template: AutoMovieMotionHumanTouch.touch,
          params: {
            target: { kind: "prop", subject: "tote", point: "inside" },
            kind: "rub",
            hand: "right",
            effector: "fingertips",
            count: 3,
            hold: 0.3,
            ...(tracking === undefined ? {} : { tracking }),
          },
          anchor: "reach",
        });
      const chain =
        cut === undefined
          ? reach
          : reach
              .until(
                cut === "early"
                  ? { type: "share", ratio: 0.08 }
                  : { type: "event", event: "strokeEnd" },
              )
              .play({ name: "flinch", template: flinch, params: {}, anchor: "withdraw" });
      const performance = new AutoMovieMotionHumanPerformance({
        seed: "moving contact",
        performers: [
          {
            subject: "actor",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [
          AutoMovieMotionHumanObject.prop(
            "tote",
            tote,
            { at: origin, yaw: 0 },
            cue === undefined
              ? undefined
              : (seconds) => {
                  onPropRead?.(seconds);
                  return {
                    at: {
                      ...origin,
                      x: origin.x + travel * share((seconds - cue) / 0.2),
                    },
                    yaw: 0,
                  };
                },
          ),
        ],
        composition: chain.node,
      });
      const bonesAt = performance.preparePerformer("actor").prepareBones([
        frame.bone,
        "rightHand",
      ]);
      const siteAt: ReturnType<AutoMovieMotionHumanPerformance["site"]> = performance.site("tote", "inside");
      const tip = (t: number): IAutoMovieVector3 =>
        placeTip(bonesAt(t)[AutoMovieEngineBoneIndex[frame.bone]]!).point;
      return {
        performance,
        tip,
        wrist: (t: number): IAutoMovieResolvedBone =>
          bonesAt(t)[AutoMovieEngineBoneIndex.rightHand]!,
        gap: (t: number): number =>
          AutoMovieEngineVector3.distance(tip(t), requireMotionValue(siteAt(t)).position),
      };
    }
    function contact(take: ITake): number {
      return requireMotionValue(take.performance.time({ of: "reach", event: "strokeEnd" }));
    }
    function meetsSite(scene: ITake): boolean {
      return scene.gap(contact(scene)) <= CONTACT;
    }
    const baseline = take(undefined);
    const start: number = requireMotionValue(baseline.performance.time({ of: "reach", event: "start" }));
    const ready: number = requireMotionValue(baseline.performance.time({ of: "reach", event: "ready" }));
    const stationary = take("observed");
    assert.deepStrictEqual(contact(stationary), contact(baseline), "stationary contact");
    assert.deepStrictEqual(AutoMovieEngineVector3.distance(
        stationary.tip((start + ready) / 2),
        baseline.tip((start + ready) / 2),
      ), 0, "stationary approach");
    assert.ok(meetsSite(stationary), "stationary displayed fingertip meets the site");
    const early = start + 0.25 * (ready - start);
    const late = start + 0.7 * (ready - start);
    const authored = take(undefined, late, -0.06);
    assert.ok(AutoMovieEngineVector3.distance(
        baseline.tip(late - 0.03),
        authored.tip(late - 0.03),
      ) > 0.01 && meetsSite(authored), "the authored motion can anticipate the prop's move and still lands");
    for (const cue of [early, late]) {
      let latestRead: number = -Infinity;
      const scene: ITake = take("observed", cue, -0.06, undefined, (t) => {
        latestRead = Math.max(latestRead, t);
      });
      assert.deepStrictEqual(requireMotionValue(scene.performance.time({ of: "reach", event: "ready" })), ready, "the moved prop does not retime the original approach");
      const miss: number = scene.gap(contact(scene));
      if (miss > CONTACT) {
        const expected: IAutoMovieResolvedBone = baseline.wrist(
          contact(baseline),
        );
        const actual: IAutoMovieResolvedBone = scene.wrist(contact(scene));
        const displacement: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          actual.worldPosition,
          expected.worldPosition,
        );
        assert.ok(false, "the played stroke lands on the moved site " +
            JSON.stringify({
              gap: miss,
              wristShift: displacement,
              nominalTurn: expected.worldRotation,
              observedTurn: actual.worldRotation,
            }));
      }
      const before: number = cue - 0.03;
      latestRead = -Infinity;
      const beforeGap: number = AutoMovieEngineVector3.distance(
        scene.tip(before),
        baseline.tip(before),
      );
      assert.ok(latestRead <= before, "a backward seek reads no prop position after the sampled second");
      assert.deepStrictEqual(beforeGap, 0, "approach before cue during a backward seek");

      latestRead = -Infinity;
      const cueGap: number = AutoMovieEngineVector3.distance(
        scene.tip(cue),
        baseline.tip(cue),
      );
      assert.ok(latestRead <= cue, "the approach reads no prop position after the authored cue");
      assert.ok(cueGap <= CONTACT, "approach at the cue stays within 1 mm");
    }

    const earlyCut: ITake = take("observed", late, -1.1, "early");
    assert.ok(requireMotionValue(earlyCut.performance.time({ of: "withdraw", event: "start" })) < late, "the early cut plays the withdrawal before the tote moves");
    const discarded: ReturnType<typeof earlyCut.performance.time> =
      earlyCut.performance.time({ of: "reach", event: "strokeEnd" });
    assert.equal(discarded.success, false, "a cut discards the unplayed contact");
    assert.equal(discarded.value, null);
    assert.equal(discarded.errors[0]!.axis, "event");
    assert.equal(discarded.errors[0]!.value, "strokeEnd");
    const exact: ITake = take("observed", late, -0.06, "contact");
    assert.deepStrictEqual(contact(exact), requireMotionValue(exact.performance.time({ of: "withdraw", event: "start" })), "the exact cut retains the contact");
    assert.ok(meetsSite(exact), "contact at the cut still lands");
    for (const cut of [undefined, "contact"] as const) {
      const refused: boolean = take("observed", late, -1.1, cut).performance.errors.some(
        (error): boolean =>
          error.kind === "reach" &&
          error.axis === "region" &&
          typeof error.value === "number" &&
          error.value > 0.5 &&
          error.reason.includes("strokeEnd"),
      );
      assert.ok(refused, "a played unreachable contact refuses");
    }
  });
});
