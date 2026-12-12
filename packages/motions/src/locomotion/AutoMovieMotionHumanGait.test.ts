import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineComposition,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieMotionHumanWalkFacing,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanSeatedTransitions,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { prepareReadPreparedVector } from "../internal/prepared-track-sampling/prepareReadPreparedVector";
import { pickUpBottle } from "../internal/test/motions/authoring/pickUpBottle";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * @evidence contracts/development/common.md#meaningful-documentation Names the two cuts and the contacts each handoff needs.
 * @evidence contracts/development/testing.md#behavioral-verification Composes public looks and both gaits, then reads the cut times, entry contacts and physical verdicts.
 * @evidence contracts/development/testing.md#independent-expectations Half of the authored one-second look is 0.5 seconds. The trailing look starts at the actual named last footfall with both feet supporting the body.
 */
test("a look hands off to travel, and the last footfall hands back to a look", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const to: IAutoMovieVector3 = { x: 0, y: 0, z: 5 };
  for (const gait of ["walk", "run"] as const) {
    const chain = AutoMovieMotionHumanChain.subject("actor")
      .play({
        name: "look",
        template: AutoMovieMotionHumanEveryday.look,
        params: {
          target: { kind: "point", frame: "world", at: { x: 0.3, y: 1.6, z: 7 } },
          duration: 1,
        },
        anchor: "before",
      })
      .until({ type: "share", ratio: 0.5 })
      .play<Pick<IAutoMovieMotionHumanWalkParams, "to">>({
        name: gait,
        template: AutoMovieMotionHumanGait[gait],
        params: { to },
        anchor: "travel",
      })
      .until({ type: "event", event: "lastFootfall" })
      .play({
        name: "look",
        template: AutoMovieMotionHumanEveryday.look,
        params: {
          target: { kind: "point", frame: "world", at: { x: -0.3, y: 1.6, z: 7 } },
          duration: 1,
        },
        anchor: "after",
      });
    const prepared = AutoMovieMotionHumanPerformance.prepare({
      seed: "travel between looks",
      performers: [{
        subject: "actor", body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      composition: chain.node,
    });
    if (!prepared.success) assert.fail(JSON.stringify(prepared.errors));
    const take: AutoMovieMotionHumanPerformance = prepared.value;
    const segments: readonly IAutoMovieMotionHumanSegment[] = take.segments("actor");
    assert.deepEqual(segments.map(({ id }) => id), ["before", "travel", "after"]);
    assert.equal(segments[1]!.entryTime, 0.5);
    assert.equal(segments[2]!.entryTime, requireMotionValue(take.time({ of: "travel", event: "lastFootfall" })));
    assert.ok(segments[2]!.context.entry.feet.left.planted);
    assert.ok(segments[2]!.context.entry.feet.right.planted);
    const findings = AutoMovieMotionHumanVerdicts.read(take).findings;
    assert.deepEqual(findings.filter(({ check }) =>
      check === "turn" || check === "jump" || check === "skate" || check === "floor"
    ), []);
  }
});

test("the last walk or run footfall carries planted legs into seating, gestures and a pickup", async () => {
  const body = await humanFixtureBody("m-average");
  const performer: IAutoMovieMotionHumanPerformer = {
    subject: "actor", body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
    proficiency: { type: "level", level: "trained" },
  };
  const design = { seed: "last footfall expressive handoff", performers: [performer] };
  for (const gait of ["walk", "run"] as const) {
    const route = AutoMovieMotionHumanChain.subject(performer.subject)
      .play<Pick<IAutoMovieMotionHumanWalkParams, "to">>({
        name: gait, anchor: "travel", template: AutoMovieMotionHumanGait[gait],
        params: { to: { x: 0, y: 0, z: 5 } },
      });
    const reference = AutoMovieMotionHumanPerformance.prepare({ ...design, composition: route.node });
    assert.ok(reference.success);
    const stop: number = requireMotionValue(reference.value.time({ of: "travel", event: "lastFootfall" }));
    const bones = reference.value.bones(performer.subject)(stop);
    const shoulder = bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const left = bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    const right = bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
    const seat = { at: {
      x: (left.x + right.x) / 2,
      y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
      z: (left.z + right.z) / 2 - 0.1,
    }, yaw: 0, depth: 0.45 };
    const { bottle } = pickUpBottle(body, shoulder, 0.03, "bottle", "grip");
    const cut = route.until({ type: "event", event: "lastFootfall" });
    for (const composition of [
      cut.play({ name: "sit", template: AutoMovieMotionHumanSeatedTransitions.sit, params: { seat } }),
      cut.play({ name: "gesture", template: AutoMovieMotionHumanEveryday.gesture, params: { kind: "shrug", count: 1 } }),
      cut.play({ name: "pickUp", template: AutoMovieMotionHumanHandling.pickUp,
        params: { prop: "bottle", handle: "grip", hand: "right", lift: 0 } }),
    ]) {
      const result = AutoMovieMotionHumanPerformance.prepare({ ...design, composition: composition.node, props: [bottle] });
      if (!result.success) assert.fail(JSON.stringify(result.errors));
      const next = result.value.segments(performer.subject)[1]!;
      assert.equal(next.entryTime, requireMotionValue(result.value.time({ of: "travel", event: "lastFootfall" })));
      assert.ok(next.context.entry.feet.left.planted && next.context.entry.feet.right.planted);
      const findings = AutoMovieMotionHumanVerdicts.read(result.value).findings;
      assert.deepEqual(findings.filter(({ check }) => ["turn", "jump", "skate", "floor"].includes(check)), [], `${gait} to ${next.name}`);
    }
  }
});

test("a trunk-recruited look rides walking and approaching while steps retain their ground contacts", async () => {
  const body = await humanFixtureBody("m-average");
  const performer: IAutoMovieMotionHumanPerformer = {
    subject: "actor", body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
    proficiency: { type: "level", level: "trained" },
  };
  const actor = AutoMovieMotionHumanChain.subject(performer.subject);
  const to: IAutoMovieVector3 = { x: 0, y: 0, z: 5 };
  const route = [
    actor.play({ name: "walk", template: AutoMovieMotionHumanGait.walk, params: { to } }),
    actor.play({ name: "approach", template: AutoMovieMotionHumanGait.approach,
      params: { target: { kind: "point", frame: "world", at: to }, at: 0.5 } }),
  ];
  for (const travel of route) {
    const result = AutoMovieMotionHumanPerformance.prepare({
      seed: "gait torso overlay", performers: [performer],
      composition: travel.over((overlay) => overlay.play({
        name: "look", template: AutoMovieMotionHumanEveryday.look,
        params: { target: { kind: "point", frame: "world", at: { x: 1.1, y: 1.5, z: 3 } }, recruit: "trunk", duration: 0.9 },
      })).node,
    });
    if (!result.success) assert.fail(JSON.stringify(result.errors));
    assert.equal(result.value.overlays(performer.subject)[0]?.name, "look");
    const findings = AutoMovieMotionHumanVerdicts.read(result.value).findings;
    assert.deepEqual(findings.filter(({ check }) => check === "skate" || check === "floor"), []);
  }
});

describe("opt-in walking clearance", () => {
  function actor(
    subject: string,
    body: IAutoMovieMotionHumanBody,
    at: IAutoMovieVector3,
    to: IAutoMovieVector3,
  ): IAutoMovieMotionHumanPerformer {
    return {
      subject, body, at,
      yaw: Math.atan2(to.x - at.x, to.z - at.z) * 180 / Math.PI,
      proficiency: { type: "level", level: "trained" },
    };
  }

  function prepare(
    steps: readonly (readonly [IAutoMovieMotionHumanPerformer, IAutoMovieMotionHumanWalkParams])[],
  ): AutoMovieMotionHumanPerformance {
    const result = AutoMovieMotionHumanPerformance.prepare({
      seed: "walking clearance",
      performers: steps.map(([person]) => person),
      composition: AutoMovieEngineComposition.parallel(...steps.map(([person, params]) =>
        AutoMovieMotionHumanChain.subject(person.subject).play({
          name: "walk", template: AutoMovieMotionHumanGait.walk, params,
        }).node)),
    });
    if (!result.success) assert.fail(JSON.stringify(result.errors));
    return result.value;
  }

  function hips(
    take: AutoMovieMotionHumanPerformance,
    subject: string,
  ): (t: number) => IAutoMovieVector3 {
    const bones: ReturnType<typeof take.bones> = take.bones(subject);
    return (t: number): IAutoMovieVector3 =>
      bones(t)[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  }

  function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    return Math.hypot(a.x - b.x, a.z - b.z);
  }

  function clearance(
    take: AutoMovieMotionHumanPerformance,
    a: (t: number) => IAutoMovieVector3,
    b: (t: number) => IAutoMovieVector3,
  ): number {
    let nearest: number = distance(a(take.end), b(take.end));
    for (let i: number = 0; i / 120 < take.end; ++i)
      nearest = Math.min(nearest, distance(a(i / 120), b(i / 120)));
    return nearest;
  }

  function clean(take: AutoMovieMotionHumanPerformance): void {
    const report: IAutoMovieMotionHumanVerdicts.IReport =
      AutoMovieMotionHumanVerdicts.read(take);
    assert.deepEqual(report.findings.filter(({ check }) =>
      ["skate", "floor", "balance", "partner"].includes(check)), []);
    assert.deepEqual(take.warnings.filter(({ axis }) => axis === "avoid.clearance"), []);
  }

  test("unused and distant clearance requests preserve the exact authored travel", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const to: IAutoMovieVector3 = { x: 0, y: 0, z: 5 };
    const from: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const person: IAutoMovieMotionHumanPerformer = actor("walker", body, from, to);
    const baseline: AutoMovieMotionHumanPerformance = prepare([[person, { to, face: 15 }]]);
    const segment: IAutoMovieMotionHumanSegment = baseline.segments(person.subject)[0]!;
    for (const avoid of [{}, { obstacles: [{ at: { x: 3, y: 0, z: 2.5 }, radius: 0.35 }] }]) {
      const routed: AutoMovieMotionHumanPerformance = prepare([[person, { to, face: 15, avoid }]]);
      const other: IAutoMovieMotionHumanSegment = routed.segments(person.subject)[0]!;
      assert.equal(routed.end, baseline.end);
      assert.deepEqual(other.motion.events, segment.motion.events);
      assert.deepEqual(other.motion.contacts, segment.motion.contacts);
      for (const t of [0, 0.41, 1.6, baseline.end])
        assert.deepEqual(routed.pose(person.subject)(t), baseline.pose(person.subject)(t));
      assert.deepEqual(routed.warnings.filter(({ axis }) => axis === "avoid.clearance"), []);
    }
  });

  test("a walker passes an authored pillar and keeps the goal and final yaw", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const from: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const to: IAutoMovieVector3 = { x: 0, y: 0, z: 5 };
    const pillar: IAutoMovieVector3 = { x: 0, y: 0, z: 2.5 };
    const person: IAutoMovieMotionHumanPerformer = actor("walker", body, from, to);
    const take: AutoMovieMotionHumanPerformance = prepare([[person, {
      to, face: 20, avoid: { clearance: 0.33, obstacles: [{ at: pillar, radius: 0.35 }] },
    }]]);
    const read: ReturnType<typeof hips> = hips(take, person.subject);
    const nearest: number = clearance(take, read, () => pillar);
    assert.ok(nearest >= 0.68, `the displayed pelvis passes both clearance radii (${nearest} m)`);
    assert.ok(distance(read(take.end), to) < 0.005);
    const rotation = take.bones(person.subject)(take.end)[AutoMovieEngineBoneIndex.hips]!.worldRotation;
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(rotation, { x: 0, y: 0, z: 1 });
    assert.ok(nclose(Math.atan2(forward.x, forward.z) * 180 / Math.PI, 20, 3));
    clean(take);
  });

  test("a nominally clear pillar leaves room for the displayed sway", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const from: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const to: IAutoMovieVector3 = { x: 0, y: 0, z: 5 };
    const person: IAutoMovieMotionHumanPerformer = actor("walker", body, from, to);
    const baseline: AutoMovieMotionHumanPerformance = prepare([[person, { to }]]);
    const read: ReturnType<typeof hips> = hips(baseline, person.subject);
    let lean: IAutoMovieVector3 = read(baseline.end / 2);
    for (let i: number = 1; i / 120 < baseline.end; ++i) {
      const point: IAutoMovieVector3 = read(i / 120);
      if (point.z > 1 && point.z < 4 && Math.abs(point.x) > Math.abs(lean.x))
        lean = point;
    }
    const radius: number = 0.33 + 0.35;
    assert.ok(Math.abs(lean.x) > 0.001, "the displayed stance sways off the authored centreline");
    const pillar: IAutoMovieVector3 = {
      x: Math.sign(lean.x) * radius + lean.x / 2,
      y: 0,
      z: lean.z,
    };
    assert.ok(Math.abs(pillar.x) > radius);
    assert.ok(clearance(baseline, read, () => pillar) < radius);
    const take: AutoMovieMotionHumanPerformance = prepare([[person, {
      to, avoid: { clearance: 0.33, obstacles: [{ at: pillar, radius: 0.35 }] },
    }]]);
    const shown: ReturnType<typeof hips> = hips(take, person.subject);
    assert.ok(clearance(take, shown, () => pillar) >= radius);
    assert.ok(distance(shown(take.end), to) < 0.005);
    clean(take);
  });

  test("an obstructed arrival retains its mark and reports the displayed clearance witness", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const from: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const to: IAutoMovieVector3 = { x: 0, y: 0, z: 3 };
    const person: IAutoMovieMotionHumanPerformer = actor("walker", body, from, to);
    const take: AutoMovieMotionHumanPerformance = prepare([[person, {
      to, avoid: { clearance: 0.33, obstacles: [{ at: to, radius: 0.35 }] },
    }]]);
    assert.ok(distance(hips(take, person.subject)(take.end), to) < 0.005);
    const warnings = take.warnings.filter(({ axis }) => axis === "avoid.clearance");
    assert.equal(warnings.length, 1);
    const warning = warnings[0]!;
    assert.equal(warning.severity, "warning");
    assert.equal(warning.location?.subject, person.subject);
    assert.ok(warning.location?.point !== undefined && warning.location.filmTime !== undefined);
    assert.ok(warning.location.filmTime > 0.5 && warning.location.filmTime <= take.end);
    assert.ok(nclose(Number(warning.value), distance(warning.location.point, to) - 0.68));
  });

  test("the order of authored walkers can change their lanes while both crossings stay clear", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const a: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const b: IAutoMovieVector3 = { x: 0, y: 0, z: 5 };
    const radius: number = body.measure.shoulderHalfWidth + body.measure.upperArmRadius + 0.12;
    const left = [actor("left", body, a, b), { to: b, avoid: { subjects: "all" as const } }] as const;
    const right = [actor("right", body, b, a), { to: a, avoid: { subjects: "all" as const } }] as const;
    for (const order of [[left, right], [right, left]]) {
      const take: AutoMovieMotionHumanPerformance = prepare(order);
      const leftHips: ReturnType<typeof hips> = hips(take, "left");
      const rightHips: ReturnType<typeof hips> = hips(take, "right");
      const gap: number = clearance(take, leftHips, rightHips);
      assert.ok(gap >= radius * 2, `the opposing walks stay ${radius * 2} m apart (nearest ${gap} m)`);
      assert.ok(distance(leftHips(take.end), b) < 0.005);
      assert.ok(distance(rightHips(take.end), a) < 0.005);
      clean(take);
    }
  });

  test("three actors can cross the same court half without meeting at one pelvis mark", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const a: IAutoMovieVector3 = { x: -3, y: 0, z: 0 };
    const b: IAutoMovieVector3 = { x: 3, y: 0, z: 0 };
    const c: IAutoMovieVector3 = { x: 0, y: 0, z: 6 };
    const left: IAutoMovieVector3 = { x: 3, y: 0, z: 6 };
    const right: IAutoMovieVector3 = { x: -3, y: 0, z: 6 };
    const middle: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const avoid = { subjects: "all" } as const;
    const take: AutoMovieMotionHumanPerformance = prepare([
      [actor("one", body, a, left), { to: left, avoid }],
      [actor("two", body, b, right), { to: right, avoid }],
      [actor("three", body, c, middle), { to: middle, avoid }],
    ]);
    const reads = [hips(take, "one"), hips(take, "two"), hips(take, "three")] as const;
    const breadth: number = body.measure.shoulderHalfWidth + body.measure.upperArmRadius;
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]] as const) {
      const gap: number = clearance(take, reads[i], reads[j]);
      assert.ok(gap >= 2 * breadth, `pelvis pair ${i}/${j} stays outside torso breadth (${gap} m)`);
    }
    for (const [i, goal] of [left, right, middle].entries())
      assert.ok(distance(reads[i]!(take.end), goal) < 0.005);
    clean(take);
  });
});

/**
 * Displayed ankles remain reachable during a curved approach and turn.
 *
 * Scenarios:
 *
 * 1. A 90° arrival after passing a via point keeps ankle errors below 2 mm
 *    immediately before toe-offs and heel strikes.
 * 2. The pelvis finishes over the requested floor destination, facing +X.
 */
function arrivalTurn(body: IAutoMovieMotionHumanBody): void {
  const to: IAutoMovieVector3 = { x: 1.5, y: 0, z: 4 };
  const performance: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance({
      seed: "walk",
      performers: [
        {
          subject: "w0",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("w0").play({
        name: "walk",
        template: AutoMovieMotionHumanGait.walk,
        params: {
          to,
          via: [{ x: 1.5, y: 0, z: 1.5 }],
          face: 90,
          stride: 0.9,
          armSwing: 1.5,
          elbows: 10,
        },
      }).node,
    });
  const segment: IAutoMovieMotionHumanSegment = performance.segments("w0")[0]!;
  const readBones: ReturnType<typeof performance.bones> = performance.bones(
    "w0",
  );
  const ankles: Record<"left" | "right", (t: number) => IAutoMovieVector3> = {
    left: ankle("leftLeg"),
    right: ankle("rightLeg"),
  };
  function ankle(
    limb: IAutoMovieMotionHumanPreparedLimb["limb"],
  ): (t: number) => IAutoMovieVector3 {
    const track: IAutoMovieMotionHumanPreparedLimb | undefined =
      segment.motion.tracks.find(
        (track: IAutoMovieMotionHumanPreparedTrack): track is IAutoMovieMotionHumanPreparedLimb =>
          track.type === "limb" && track.limb === limb,
      );
    assert.ok(track !== undefined, `the walk publishes the ${limb} ankle target`);
    return prepareReadPreparedVector(track!.position);
  }
  for (const kind of ["ToeOff", "HeelStrike"] as const)
    assert.ok(segment.motion.events.some((event: IAutoMovieMotionEvent): boolean =>
        event.name.includes(kind),
      ), `the walk publishes ${kind} boundaries`);
  for (const e of segment.motion.events) {
    if (!/HeelStrike|ToeOff/.test(e.name)) continue;
    const local: number = e.time - 0.002;
    const seconds: number = segment.offset + local;
    if (seconds < segment.entryTime) continue;
    const bones = readBones(seconds);
    for (const side of ["left", "right"] as const) {
      const goal: IAutoMovieVector3 = ankles[side](local);
      const shown: IAutoMovieVector3 =
        bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!.worldPosition;
      const miss: number = AutoMovieEngineVector3.distance(goal, shown);
      const hip = bones[AutoMovieEngineBoneIndex[`${side}UpperLeg`]]!.worldPosition;
      const knee = bones[AutoMovieEngineBoneIndex[`${side}LowerLeg`]]!.worldPosition;
      const length: number =
        AutoMovieEngineVector3.distance(hip, knee) +
        AutoMovieEngineVector3.distance(knee, shown);
      const joint = miss > 0.002
        ? performance.pose("w0")(seconds).joints.find(
            ({ bone }) => bone === `${side}UpperLeg`,
          )
        : undefined;
      assert.ok(miss <= 0.002, `${e.name} keeps the ${side} ankle within 2 mm (miss ${miss} m at local ${local} s, target ${JSON.stringify(goal)}, shown ${JSON.stringify(shown)}, hip reach ${AutoMovieEngineVector3.distance(hip, goal)} of ${length} m, upper leg ${JSON.stringify(joint)})`);
    }
  }
  const hips: IAutoMovieResolvedBone = readBones(performance.end)[
    AutoMovieEngineBoneIndex.hips
  ]!;
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    hips.worldRotation,
    { x: 0, y: 0, z: 1 },
  );
  // The walk stops with the pelvis over its destination (`planHumanWalk`),
  // the rig origin behind it by the pelvis's rest offset.
  const miss: number = Math.hypot(
    hips.worldPosition.x - to.x,
    hips.worldPosition.z - to.z,
  );
  const angle: number = Math.atan2(Math.abs(forward.z), forward.x);
  assert.ok(miss <= 0.02 && angle <= Math.PI / 60, `the pelvis stands within 2 cm of its goal and faces +X within 3° (miss ${miss} m, heading error ${(angle * 180) / Math.PI}°)`);
}

/**
 * A short walk cut in from standing holds the material point of each rocker.
 *
 * Scenarios:
 *
 * 1. During the opening push, the displayed toe stays on its floor point
 *    as the heel lifts.
 * 2. During loading, the newly landed heel stays on its strike point.
 */
function shortWalkRockers(body: IAutoMovieMotionHumanBody): void {
  const take: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance({
      seed: "walk-contact",
      performers: [
        {
          subject: "walker",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("walker")
        .play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: 1 },
        })
        .until({ type: "share", ratio: 0.5 })
        .play({
          name: "walk",
          template: AutoMovieMotionHumanGait.walk,
          params: { to: { x: 0, y: 0, z: 0.5 } },
        }).node,
    });
  const walk: IAutoMovieMotionHumanSegment = take.segments("walker")[1]!;
  const bones: ReturnType<typeof take.bones> = take.bones("walker");
  const contacts: readonly IAutoMovieMotionHumanPreparedContact[] =
    walk.motion.contacts;
  const toe: IAutoMovieMotionHumanPreparedContact | undefined = contacts.find(
    (c: IAutoMovieMotionHumanPreparedContact): boolean => c.socket === "toe",
  );
  const strike: IAutoMovieMotionEvent = walk.motion.events.find(
    (e: IAutoMovieMotionEvent): boolean => e.name.endsWith("HeelStrike1"),
  )!;
  const heel: IAutoMovieMotionHumanPreparedContact | undefined = contacts.find(
    (c: IAutoMovieMotionHumanPreparedContact): boolean =>
      c.socket === "heel" &&
      nclose(c.start * walk.motion.end, strike.time, 1e-9),
  );
  assert.ok(toe !== undefined && heel !== undefined, "both rockers declare their actual sole socket");
  if (toe === undefined || heel === undefined) return;
  function socket(
    contact: IAutoMovieMotionHumanPreparedContact,
    kind: "toe" | "heel",
    u: number,
  ): IAutoMovieVector3 {
    const side: "Left" | "Right" = contact.part === "leftFoot"
      ? "Left"
      : "Right";
    const frame: IAutoMovieMotionHumanBody["surfaces"]["sockets"]["toeLeft"] =
      body.surfaces.sockets[`${kind}${side}`];
    const time: number = walk.offset +
      walk.motion.end * (contact.start + u * (contact.end - contact.start));
    const bone: IAutoMovieResolvedBone =
      bones(time)[AutoMovieEngineBoneIndex[frame.bone]]!;
    return AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, frame.point),
    );
  }
  for (const [kind, contact] of [
    ["toe", toe],
    ["heel", heel],
  ] as const) {
    const anchor: IAutoMovieVector3 = socket(contact, kind, 0);
    for (const u of [0.25, 0.5, 0.75, 0.99]) {
      const point: IAutoMovieVector3 = socket(contact, kind, u);
      assert.ok(Math.abs(point.y) <= AutoMovieEngineFilmTolerance.SLIP &&
          vclose(point, anchor, AutoMovieEngineFilmTolerance.SLIP), `the displayed ${kind} keeps its floor point at stance share ${u}`);
    }
  }
  assert.ok(socket(toe, "heel", 0.75).y - socket(toe, "heel", 0).y >
      AutoMovieEngineFilmTolerance.SITE, "rocking from the planted toe visibly lifts the heel");
}

/**
 * `AutoMovieMotionHumanGait.walk` displays its feet where its plan puts them.
 *
 * Scenarios:
 *
 * 1. A 90° arrival after passing a via point keeps ankle errors below 2 mm
 *    immediately before toe-offs and heel strikes, and the pelvis finishes
 *    over the requested floor destination, facing +X.
 * 2. A short walk cut in from standing holds the material point of each rocker:
 *    the toe on its floor point as the heel lifts in the opening push, and the
 *    newly landed heel on its strike point during loading.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The displayed arrival turn and the rockers of a short walk follow their prepared controls.
 * @evidence contracts/development/testing.md#behavioral-verification Evaluates the stock walk through an arrival turn and a short walk cut in from standing.
 * @evidence contracts/development/testing.md#independent-expectations The displayed arrival compares the pelvis with the destination, where the walk stops it (`planHumanWalk`), within 2 cm, and its heading with the requested yaw within 3 degrees. Each rocker must hold its displayed world-space socket at the floor, and the forefoot rocker must lift the heel.
 */
describe("AutoMovieMotionHumanGait walk", () => {
  test("displays the walk's feet and pelvis where its arrival and rockers place them", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    arrivalTurn(body);
    shortWalkRockers(body);
  });
});

describe("actions run arrival", () => {
  /** The step a planted foot's jump is read at, seconds: a millisecond. */
  const READ: number = 0.001;

  /**
   * A run arrives without jumping its feet and squares up to its facing only
   * once it has stopped.
   *
   * A sprint's closing stance lands heel first and rolls flat over a walking
   * stance's heel rocker (`walkFootStance.landing`), and its stance pitch is
   * knotted at that rocker's end (`walkStepFoot.rockers`): read through it, a
   * pitch carried past the hand-over sank the ankle 37 mm in a millisecond. A
   * run facing off its way at the arrival lands along its way, because a pelvis
   * turned off a run's line crosses the landing leg over the trailing one, and
   * takes the turn in place (`walkSteps`).
   *
   * The body is the stored average man, standing at the origin facing +Z.
   *
   * Scenarios:
   *
   * 1. A 6 m sprint: through each foot's closing stance, from its last heel
   *    strike to the end, its displayed ankle moves at most 3 mm a millisecond (a
   *    foot rolling flat and planted, never a step).
   * 2. A 5 m run that ends facing +X (90 degrees off its way): while the pelvis
   *    moves faster than 1 m/s it faces within 8 degrees of its way, and it ends
   *    facing +X within a degree, standing.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the planted closing stance of a sprint and a run's arrival turn taken in place after it stops.
   * @evidence contracts/development/testing.md#behavioral-verification Plans a sprint and a turning run through the public chain and reads the displayed ankles, the pelvis's heading and its speed.
   * @evidence contracts/development/testing.md#independent-expectations A foot set down at rest and planted moves under a few millimetres a millisecond; a pelvis on its line faces the way it moves, and the requested facing fixes the final heading.
   */
  test("A run arrives without jumping its feet and squares up to its facing only once it has stopped", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    function perform(
      chain: AutoMovieMotionHumanChain,
    ): AutoMovieMotionHumanPerformance {
      const input: IAutoMovieMotionHumanPerformance.IInput = {
        seed: "run-arrival",
        props: [],
        performers: [
          {
            subject: "runner",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: chain.node,
      };
      return new AutoMovieMotionHumanPerformance(input);
    }

    // 1. The sprint's arrival.
    const sprint: AutoMovieMotionHumanPerformance = perform(
      AutoMovieMotionHumanChain.subject("runner").play({
        name: "run",
        template: AutoMovieMotionHumanGait.run,
        params: {
          to: { x: 0, y: 0, z: 6 },
          pace: "sprint",
        },
      }),
    );
    const run: IAutoMovieMotionHumanSegment = sprint.segments("runner")[0]!;
    const end: number = run.end;
    const bones = sprint.bones("runner");
    let step: number = 0;
    for (const side of ["left", "right"] as const) {
      // The foot's closing stance, from its own last heel strike.
      const from: number = Math.max(
        ...run.motion.events
          .filter((e: IAutoMovieMotionEvent): boolean =>
            e.name.startsWith(`${side}HeelStrike`),
          )
          .map(
            (e: IAutoMovieMotionEvent): number =>
              run.offset + e.time,
          ),
      );
      const bone: AutoMovieHumanoidBone = `${side}Foot`;
      let before: IAutoMovieVector3 =
        bones(from)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      for (let t: number = from + READ; t <= end; t += READ) {
        const now: IAutoMovieVector3 =
          bones(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
        step = Math.max(
          step,
          Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z),
        );
        before = now;
      }
    }
    assert.ok(step <= 0.003, "the sprint's closing feet never jump");

    // 2. The arrival turn.
    const turning: AutoMovieMotionHumanPerformance = perform(
      AutoMovieMotionHumanChain.subject("runner").play({
        name: "run",
        template: AutoMovieMotionHumanGait.run,
        params: {
          to: { x: 0, y: 0, z: 5 },
          pace: "run",
          face: 90,
        },
      }),
    );
    const segment: IAutoMovieMotionHumanSegment = turning.segments("runner")[0]!;
    const last: number = segment.end;
    const posture = turning.posture("runner");
    let off: number = 0;
    for (let t: number = segment.entryTime; t < last; t += 0.02) {
      const a: IAutoMovieVector3 = posture(t).root;
      const b: IAutoMovieVector3 = posture(t + 0.01).root;
      if (Math.hypot(b.x - a.x, b.z - a.z) / 0.01 <= 1) continue;
      off = Math.max(off, Math.abs(posture(t).yaw));
    }
    assert.ok(off <= 8, "at speed the pelvis faces its way");
    assert.ok(Math.abs(posture(last).yaw - 90) <= 1, "it stops facing +X");
  });
});

describe("actions walk backward swing", () => {
  /*
   * Degrees the thigh's flexion may read past its toe-off value: the swing holds
   * the thigh on its bound in the leg's own plane, while the knee leaving the
   * floor is turned out a little, which reads the same thigh up to 1.4 degrees
   * less forward; without the bound the swing reads 5 to 17 degrees past it.
   */
  const TOLERANCE: number = 1.5;

  /**
   * A backward walk's swinging thigh flexes no further than it did as its foot
   * left the floor, the knee lifting the foot behind the hip: backward walking
   * plays forward walking in reverse at the hip and the knee.
   *
   * Scenarios:
   *
   * 1. Over the middle half of every swing of a stock backward walk, each thigh's
   *    flexion in the pelvis's frame stays within its flexion at the swing's
   *    toe-off.
   */
  test("A backward walk's swinging thigh flexes no further than it did as its foot left the floor, the knee lifting the foot behind the hip: backward walking plays forward walking in reverse at the hip and the knee", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const performance: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "walk",
        performers: [
          {
            subject: "w0",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject("w0").play({
          name: "walk",
          template: AutoMovieMotionHumanGait.walk,
          params: {
            to: { x: 0, y: 0, z: -3 },
            facing: { type: "yaw", yaw: 0 },
          },
        }).node,
      });

    // The thigh's forward angle in the pelvis's frame, degrees: the hip's
    // flexion in its sagittal plane, the canonical rig resting unrotated.
    const readBones = performance.bones("w0");
    function flexion(side: AutoMovieHumanSide, seconds: number): number {
      const bones = readBones(seconds);
      const hip: IAutoMovieVector3 =
        bones[AutoMovieEngineBoneIndex[`${side}UpperLeg`]]!.worldPosition;
      const knee: IAutoMovieVector3 =
        bones[AutoMovieEngineBoneIndex[`${side}LowerLeg`]]!.worldPosition;
      const thigh: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(
          bones[AutoMovieEngineBoneIndex["hips"]]!.worldRotation,
        ),
        { x: knee.x - hip.x, y: knee.y - hip.y, z: knee.z - hip.z },
      );
      return (Math.atan2(thigh.z, Math.hypot(thigh.x, thigh.y)) * 180) / Math.PI;
    }

    const segment = performance.segments("w0")[0]!;
    const at = (name: string): number | undefined => {
      const event = segment.motion.events.find((e) => e.name === name);
      return event === undefined ? undefined : segment.offset + event.time;
    };
    let swings: number = 0;
    for (const event of segment.motion.events) {
      const match: RegExpMatchArray | null = event.name.match(
        /^(left|right)ToeOff(\d+)$/,
      );
      if (match === null) continue;
      const side: AutoMovieHumanSide = match[1] as AutoMovieHumanSide;
      const off: number = at(event.name)!;
      const on: number | undefined = at(`${side}HeelStrike${match[2]}`);
      if (on === undefined || on <= off) continue;
      ++swings;
      const left: number = flexion(side, off);
      let most: number = -Infinity;
      for (let u: number = 0.25; u <= 0.75 + 1e-9; u += 0.05)
        most = Math.max(most, flexion(side, off + u * (on - off)));
      assert.ok(most <= left + TOLERANCE, `${event.name}: the swing's thigh flexes ${most.toFixed(
        1,
      )} degrees, within the ${left.toFixed(1)} it left the floor at`);
    }
    assert.ok(swings >= 2, `the walk swings (${swings})`);
  });
});

describe("actions walk facing sideways", () => {
  interface ISpeed {
    speed: number;
    time: number;
    bone: IAutoMovieResolvedBone["bone"] | undefined;
  }

  /**
   * The greatest speed of any bone over consecutive samples `step` apart, in
   * metres per second; a step whose bones move more than 0.15 m is resampled in
   * eighths, so a fast swing reads its own speed and a jump reads as a jump.
   */
  function maxSpeed(
    performance: AutoMovieMotionHumanPerformance,
    from: number,
    to: number,
    step: number,
  ): ISpeed {
    let fastest: ISpeed = { speed: 0, time: from, bone: undefined };
    const readBones = performance.bones("d");
    let previous = readBones(from);
    for (let t: number = from + step; t <= to; t += step) {
      const bones: IAutoMovieResolvedBones = readBones(t);
      const moved = farthest(previous, bones);
      const sample: ISpeed =
        moved.distance > 0.15 && step > 1 / 240
          ? maxSpeed(performance, t - step, t, step / 8)
          : { speed: moved.distance / step, time: t, bone: moved.bone };
      if (sample.speed > fastest.speed) fastest = sample;
      previous = bones;
    }
    return fastest;
  }

  /** The farthest any bone moved between two readings, metres. */
  function farthest(
    a: IAutoMovieResolvedBones,
    b: IAutoMovieResolvedBones,
  ): { distance: number; bone: IAutoMovieResolvedBone["bone"] | undefined } {
    let distance: number = 0;
    let name: IAutoMovieResolvedBone["bone"] | undefined;
    for (const [index, bone] of b.entries()) {
      if (bone === undefined) continue;
      const before: IAutoMovieVector3 = a[index]!.worldPosition;
      const moved: number = Math.hypot(
        bone.worldPosition.x - before.x,
        bone.worldPosition.y - before.y,
        bone.worldPosition.z - before.z,
      );
      if (moved > distance) {
        distance = moved;
        name = bone.bone;
      }
    }
    return { distance, bone: name };
  }

  /**
   * A defender who runs in and then walks sideways keeps a continuous pose
   * whichever way the walk faces: toward a subject, at a fixed heading, or along
   * the way (issue #4276, where such a walk threw in the limb solver).
   *
   * Fixture: the average adult runs 3 m along +Z from the origin, then walks 4 m
   * along +X to (4, 0, 3). The subject stands at (0, 0, 11).
   *
   * Scenarios:
   *
   * 1. Facing toward the subject, the hips at the walk's end face the subject from
   *    (4, 0, 3): `atan2(0 - 4, 11 - 3)`, -26.6 degrees about +Y, within 10
   *    degrees.
   * 2. Facing a fixed heading of 0 degrees, the hips end facing +Z, within 10
   *    degrees.
   * 3. With no facing, the hips end facing along the way, +X, 90 degrees, within 10
   *    degrees.
   * 4. In each, no bone moves faster than 15 m/s between samples, read at 30 fps and
   *    in eighths of any frame where a bone moves more than 0.15 m, so no sample
   *    jumps (a running foot's swing peaks near 9 m/s).
   */
  test("A defender who runs in and then walks sideways keeps a continuous pose whichever way the walk faces: toward a subject, at a fixed heading, or along the way (issue #4276, where such a walk threw in the limb solver)", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const end: IAutoMovieVector3 = { x: 4, y: 0, z: 3 };
    const subject: IAutoMovieVector3 = { x: 0, y: 0, z: 11 };
    const cases: [
      string,
      IAutoMovieMotionHumanWalkFacing.IFacing | undefined,
      number,
    ][] = [
      [
        "toward the subject",
        { type: "toward", toward: subject },
        (Math.atan2(subject.x - end.x, subject.z - end.z) * 180) / Math.PI,
      ],
      ["a fixed heading", { type: "yaw", yaw: 0 }, 0],
      ["along the way", undefined, 90],
    ];
    for (const [label, facing, heading] of cases) {
      const performance: AutoMovieMotionHumanPerformance =
        new AutoMovieMotionHumanPerformance({
          seed: "defender",
          performers: [
            {
              subject: "d",
              body,
              at: { x: 0, y: 0, z: 0 },
              yaw: 0,
              proficiency: { type: "level", level: "trained" },
            },
          ],
          composition: AutoMovieMotionHumanChain.subject("d")
            .play({
              name: "run",
              template: AutoMovieMotionHumanGait.run,
              params: { to: { x: 0, y: 0, z: 3 } },
            })
            .play({
              name: "walk",
              template: AutoMovieMotionHumanGait.walk,
              params: { to: end, ...(facing === undefined ? {} : { facing }) },
            }).node,
        });

      // 4. A frame where a bone moves far is read again in eighths: a jump
      // stays as large in an eighth, while a running foot's swing shrinks.
      const fastest: ISpeed = maxSpeed(performance, 0, performance.end, 1 / 30);
      const action = performance.segments("d").find(
        (segment) => segment.entryTime <= fastest.time && fastest.time < segment.end,
      );
      assert.ok(fastest.speed <= 15, `facing ${label}: no bone moves faster than 15 m/s (${fastest.speed.toFixed(
        2,
      )} m/s at ${fastest.time.toFixed(6)} s, ${action?.name ?? "end"}, ${fastest.bone ?? "unknown"})`);
      // 1-3.
      const hips: IAutoMovieResolvedBone = performance.bones("d")(
        performance.end,
      )[AutoMovieEngineBoneIndex.hips]!;
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        hips.worldRotation,
        { x: 0, y: 0, z: 1 },
      );
      const yaw: number = (Math.atan2(forward.x, forward.z) * 180) / Math.PI;
      const off: number = Math.abs(((yaw - heading + 540) % 360) - 180);
      assert.ok(off <= 10, `facing ${label}: the hips end at ${yaw.toFixed(
        1,
      )} degrees, expected ${heading.toFixed(1)}`);
    }
  });
});

describe("actions walk in place", () => {
  /**
   * A walk to where the feet already stand, to the film's site bound, turns in
   * place to its facing the short way.
   *
   * Scenarios:
   *
   * 1. Turned to 90 degrees where it stands and then asked to the same point
   *    facing 180, a trained performer's heading rises from 90 to 180 and never
   *    leaves them by more than 10 degrees: the feet closed up a few millimetres
   *    off the point, which is no way to set off along.
   * 2. Its feet's middle stays within the site bound of where it stood.
   *
   * @evidence contracts/development/common.md#meaningful-documentation A walk to the current site takes the short turn and keeps its foot midpoint within the site bound.
   * @evidence contracts/development/testing.md#behavioral-verification Plays walks with successive destination headings and samples the displayed pelvis and both ankles.
   * @evidence contracts/development/testing.md#independent-expectations The authored 90- and 180-degree headings fix the short arc, and the initial displayed foot midpoint fixes the site.
   */
  test("A walk to where the feet already stand, to the film's site bound, turns in place to its facing the short way", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const to = { x: 0, y: 0, z: 0.65 };
    const performance: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "walk in place",
        performers: [
          {
            subject: "w0",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject("w0")
          .play({
            name: "walk",
            template: AutoMovieMotionHumanGait.walk,
            params: { to },
          })
          .play({
            name: "walk",
            template: AutoMovieMotionHumanGait.walk,
            params: { to, face: 90 },
            anchor: "quarter",
          })
          .play({
            name: "walk",
            template: AutoMovieMotionHumanGait.walk,
            params: { to, face: 180 },
            anchor: "reverse",
          }).node,
      });
    const readBones = performance.bones("w0");
    const reverse = performance
      .segments("w0")
      .find((segment) => segment.id === "reverse")!;
    let least: number = Infinity;
    let most: number = -Infinity;
    for (let k: number = 0; k <= 100; ++k) {
      const seconds: number = reverse.offset + (reverse.motion.end * k) / 100;
      const hips: IAutoMovieResolvedBone =
        readBones(seconds)[AutoMovieEngineBoneIndex.hips]!;
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        hips.worldRotation,
        { x: 0, y: 0, z: 1 },
      );
      const signed: number = AutoMovieEngineMath.degrees(
        Math.atan2(forward.x, forward.z),
      );
      // Use the alias nearest the middle of the requested 90-to-180 turn.
      const yaw: number = 135 + AutoMovieEngineMath.shortestDegrees(signed - 135);
      least = Math.min(least, yaw);
      most = Math.max(most, yaw);
    }
    assert.ok(least >= 80 && most <= 190 && most >= 179.999, `the heading goes from 90 to 180 the short way (${least} to ${most})`);
    const middle = (seconds: number): { x: number; z: number } => {
      const bones = readBones(seconds);
      const left = bones[AutoMovieEngineBoneIndex["leftFoot"]]!.worldPosition;
      const right = bones[AutoMovieEngineBoneIndex["rightFoot"]]!.worldPosition;
      return { x: (left.x + right.x) / 2, z: (left.z + right.z) / 2 };
    };
    const stood = middle(reverse.offset);
    const ended = middle(performance.end);
    const off: number = Math.hypot(ended.x - stood.x, ended.z - stood.z);
    assert.ok(off <= AutoMovieEngineFilmTolerance.SITE, `the feet's middle stays where it stood (${off} m)`);
  });
});

describe("actions walk reverse reach", () => {
  function prepareWalk(
    body: IAutoMovieMotionHumanBody,
    facing: IAutoMovieMotionHumanWalkFacing.IFacing,
  ): AutoMovieMotionHumanPerformance {
    return new AutoMovieMotionHumanPerformance({
      seed: "walk",
      performers: [
        {
          subject: "w0",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("w0").play({
        name: "walk",
        template: AutoMovieMotionHumanGait.walk,
        params: {
          to: { x: 0, y: 0, z: -4 },
          via: [{ x: 0, y: 0, z: -1.5 }],
          facing,
          face: 0,
          stride: 0.9,
          armSwing: 1.5,
          elbows: 10,
        },
      }).node,
    });
  }

  /**
   * A backward walk keeps the swing ankle inside the leg's reach while the
   * departing sole anchor fades out. Sample the early swing after each toe-off.
   *
   * Scenarios:
   *
   * 1. A fixed yaw of zero keeps the stock backward walk within ankle reach.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The backward walk keeps its ankle within leg reach during early swing as its sole contact fades.
   * @evidence contracts/development/testing.md#behavioral-verification Plays a stock backward walk and compares its displayed ankle with the prepared limb track's world-space target after each toe-off.
   * @evidence contracts/development/testing.md#independent-expectations The 2 mm distance bound directly compares displayed ankle and goal at the tested instants and would fail if the departing foot retained an unreachable target.
   */
  test("A backward walk keeps the swing ankle inside the leg's reach while the departing sole anchor fades out", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const performance: AutoMovieMotionHumanPerformance = prepareWalk(body, {
      type: "yaw",
      yaw: 0,
    });
    const readBones = performance.bones("w0");
    const { motion, offset } = performance.segments("w0")[0]!;
    const targets = {
      left: target("leftLeg"),
      right: target("rightLeg"),
    };
    function target(
      limb: "leftLeg" | "rightLeg",
    ): (t: number) => IAutoMovieVector3 {
      const track: IAutoMovieMotionHumanPreparedLimb | undefined =
        motion.tracks.find(
          (
            track: IAutoMovieMotionHumanPreparedTrack,
          ): track is IAutoMovieMotionHumanPreparedLimb =>
            track.type === "limb" && track.limb === limb,
        );
      assert.ok(track !== undefined && track.input === undefined && track.on === undefined, `the backward walk publishes a world-space ${limb} ankle target`);
      return prepareReadPreparedVector(track!.position);
    }
    const toeOffs: readonly IAutoMovieMotionEvent[] = motion.events.filter(
      (event: IAutoMovieMotionEvent): boolean =>
        /^(left|right)ToeOff\d+$/.test(event.name),
    );
    assert.ok(toeOffs.length !== 0, "the backward walk publishes toe-offs");
    for (const event of toeOffs) {
      const side = event.name.startsWith("left") ? "left" : "right";
      for (const delay of [0.025, 0.05, 0.075]) {
        const local: number = event.time + delay;
        const goal: IAutoMovieVector3 = targets[side](local);
        const ankle: IAutoMovieVector3 =
          readBones(offset + local)[AutoMovieEngineBoneIndex[`${side}Foot`]]!
            .worldPosition;
        const miss: number = AutoMovieEngineVector3.distance(goal, ankle);
        assert.ok(miss <= 0.002, `${event.name} keeps the ankle within 2 mm at ${delay} s (miss ${miss} m)`);
      }
    }
  });
});
