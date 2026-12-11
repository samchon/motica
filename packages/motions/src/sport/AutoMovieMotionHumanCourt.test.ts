import assert from "node:assert/strict";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeFrame,
  AutoMovieArchetypeSphericalBall,
} from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanWalkFacing,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieMotionPropLaunch,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCourt as Court,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFrame as Frame,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { stockCourtBall } from "../internal/test/motions/stockCourtBall";
import {
  ballPossessions,
} from "../internal/test/motions/authoring/ballPossessions";
import {
  stockCourtPassFixture,
} from "../internal/test/motions/fixtures/stockCourtPassFixture";
import { assertDeepClose } from "../internal/test/motions/assertDeepClose";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";

/**
 * @evidence contracts/development/testing.md#behavioral-verification Reads projected poses and plants of an authored attacker and defender on their shared film clock.
 * @evidence contracts/development/testing.md#independent-expectations The attacker's displayed root and the hoop fix the delayed target line and requested gap, independently of the defender's plan.
 */
test("the guard follows a driving opponent along the defended line", async () => {
  const body = await humanFixtureBody("m-average");
  const hoop: IAutoMovieVector3 = { x: 0, y: 0, z: 4 };
  const lag: number = 0.2;
  const gap: number = 0.9;
  const start: IAutoMovieVector3 = { x: -0.5, y: 0, z: 0 };
  const line = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(hoop, start));
  const proficiency = { type: "level", level: "trained" } as const;
  const drive = AutoMovieMotionHumanChain.subject("drive").play({
    name: "walk",
    template: AutoMovieMotionHumanGait.walk,
    params: { to: { x: 0.45, y: 0, z: 0.8 }, pace: "slow" },
  });
  const guard = AutoMovieMotionHumanChain.subject("guard").play({
    name: "guard",
    template: Court.guard,
    params: { opponent: "drive", protect: hoop, gap, seconds: 3.5, reactionLag: lag },
  });
  const input = {
    seed: "court guard",
    performers: [
      { subject: "drive", body, at: start, yaw: 30, proficiency },
      { subject: "guard", body, at: AutoMovieEngineVector3.addScaled(start, line, gap), yaw: -173, proficiency },
    ],
    composition: { type: "parallel" as const, parts: [drive.node, guard.node] },
  };
  const result = AutoMovieMotionHumanPerformance.prepare(input);
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  const take = result.value;
  const footfalls = take.segments("guard").flatMap(({ motion }) => motion.events).filter(({ name }) => name.includes("HeelStrike"));
  assert.ok(footfalls.length >= 2, "the guard changes stance with real stepping");
  const frame = take.frame({ people: [{ subject: "guard", bones: ["head"], contacts: true }] });
  if (!frame.success) assert.fail(JSON.stringify(frame.errors));
  assert.ok(frame.value !== null);
  const attacker = take.pose("drive");
  const defender = take.pose("guard");
  const stop = take.segments("guard")[0]!.end;
  for (const t of [0.35, stop * 0.4, stop * 0.6, stop * 0.8, stop - 0.1]) {
    const live = attacker(Math.max(0, t - lag)).root!.translation;
    const delta = { x: hoop.x - live.x, y: 0, z: hoop.z - live.z };
    const aimed = AutoMovieEngineVector3.addScaled(live, AutoMovieEngineVector3.normalize(delta), gap);
    const own = defender(t).root!.translation;
    assert.ok(Math.hypot(own.x - aimed.x, own.z - aimed.z) < 0.23, `the guard stays on the delayed line at ${t} s`);
    const shown = frame.value(t).people[0]!;
    const head = shown.bones![AutoMovieEngineBoneIndex.head]!;
    const forward = AutoMovieEngineQuaternion.rotateVector(head.worldRotation, { x: 0, y: 0, z: 1 });
    assert.ok(forward.x * (live.x - own.x) + forward.z * (live.z - own.z) > 0, `the guard faces the driver at ${t} s`);
    assert.ok(shown.contacts!.active.some(({ window }) => window.contact.kind === "plant"), `the guard bears weight at ${t} s`);
  }
  const verdict = AutoMovieMotionHumanVerdicts.read(take);
  assert.deepEqual(verdict.findings.filter(({ check }) => ["skate", "floor", "balance", "partner"].includes(check)), []);

  const crowded = AutoMovieMotionHumanChain.subject("guard").play({
    name: "guard",
    template: Court.guard,
    params: {
      opponent: "drive",
      protect: AutoMovieEngineVector3.addScaled(start, line, gap / 2),
      gap,
      seconds: 3.5,
      reactionLag: lag,
    },
  });
  const blocked = AutoMovieMotionHumanPerformance.prepare({
    ...input,
    composition: { type: "parallel", parts: [drive.node, crowded.node] },
  });
  if (blocked.success) assert.fail("the attacker and defended point cannot fit the authored gap");
  const failure = blocked.errors.find(({ axis }) => axis === "gap");
  assert.equal(failure?.kind, "reach");
  const feasible = failure?.feasible;
  assert.ok(feasible?.kind === "range" && feasible.maximum !== null);
  assert.ok(nclose(feasible.maximum, gap / 2));
  assert.deepEqual(blocked.value.segments("guard"), []);
});

test("a guard already on the line keeps both plants for the authored seconds", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const target: IAutoMovieVector3 = { x: 0, y: 0, z: 4 };
  const place: IAutoMovieVector3 = { x: 0, y: 0, z: 0.9 };
  const proficiency = { type: "level", level: "trained" } as const;
  const duration: number = 3.5;
  const other = AutoMovieMotionHumanChain.subject("driver").play({
    name: "stand",
    template: AutoMovieMotionHumanEveryday.stand,
    params: { hold: 4.5, sway: 0 },
  });
  function against(yaw: 0 | 180) {
    // The two entered pelvises include the body's forward standing lean.
    // A defender facing back subtracts that offset from its world placement.
    const gap: number = place.z - (yaw === 180 ? 2 * body.upright.lean : 0);
    const guard = AutoMovieMotionHumanChain.subject("defender").play({
      name: "guard",
      template: Court.guard,
      params: { opponent: "driver", protect: target, gap, seconds: duration },
    });
    return AutoMovieMotionHumanPerformance.prepare({
      seed: "stationary court guard",
      performers: [
        { subject: "driver", body, at: { x: 0, y: 0, z: 0 }, yaw: 0, proficiency },
        { subject: "defender", body, at: place, yaw, proficiency },
      ],
      composition: { type: "parallel", parts: [other.node, guard.node] },
    });
  }
  const prepared = against(180);
  if (!prepared.success) assert.fail(JSON.stringify(prepared.errors));
  const segment: IAutoMovieMotionHumanSegment = prepared.value.segments("defender")[0]!;
  assert.ok(nclose(segment.end - segment.offset, duration), `guard end ${segment.end - segment.offset} s`);
  assert.ok(segment.motion.events.every(({ name }): boolean => !/HeelStrike|ToeOff/.test(name)));
  const frame = prepared.value.frame({ people: [{ subject: "defender", contacts: true }] });
  if (!frame.success) assert.fail(JSON.stringify(frame.errors));
  assert.ok(frame.value !== null);
  const late = frame.value(segment.offset + 3.4).people[0]!;
  const bearing = late.contacts!.active.filter(({ window }) => window.contact.kind === "plant");
  assert.deepEqual(bearing.map(({ window }) => window.contact.part).sort(), ["leftFoot", "rightFoot"]);
  const hips = prepared.value.bones("defender");
  const upright: number = hips(0)[AutoMovieEngineBoneIndex.hips]!.worldPosition.y;
  const ready: number = hips(segment.offset + 3.4)[AutoMovieEngineBoneIndex.hips]!.worldPosition.y;
  assert.ok(upright - ready > 0.04, `the stationary guard bears weight in a crouch (${upright - ready} m)`);
  const away = against(0);
  if (away.success) assert.fail("a fixed rear-facing stance cannot guard the opponent");
  assert.deepEqual(away.errors.map(({ kind, axis }) => [kind, axis]), [["base", "facing"]]);
  assert.deepEqual(away.value.segments("defender"), []);
});

/**
 * @evidence contracts/development/testing.md#behavioral-verification Composes a planted attacker and a moving protected prop, then reads the defender's placed pelvis and chest.
 * @evidence contracts/development/testing.md#independent-expectations The protected point changes sides of the attacker. The defender's across positions change signs and its displayed forward axes continue to face the attacker.
 */
test("the guard turns with a protected prop across the attacker line", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const goal = (t: number): IAutoMovieVector3 => ({
    x: -1.35 + 2.7 * Math.min(1, Math.max(0, t / 2)),
    y: 0,
    z: 1.6,
  });
  const frame = (t: number): IAutoMovieRigidTransform => ({
    position: goal(t),
    rotation: AutoMovieEngineQuaternion.identity(),
  });
  const moving: IAutoMovieMotionHumanProp = {
    subject: "protected",
    frame: frame(0),
    motion: frame,
    points: { center: { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 } } },
  };
  const proficiency = { type: "level", level: "trained" } as const;
  const gap: number = 0.9;
  const entry: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.normalize(goal(0)),
    gap,
  );
  const result = AutoMovieMotionHumanPerformance.prepare({
    seed: "moving protected point",
    performers: [
      { subject: "driver", body, at: { x: 0, y: 0, z: 0 }, yaw: 0, proficiency },
      {
        subject: "guard", body, at: entry,
        yaw: Math.atan2(-entry.x, -entry.z) * 180 / Math.PI,
        proficiency,
      },
    ],
    props: [moving],
    composition: {
      type: "parallel",
      parts: [
        AutoMovieMotionHumanChain.subject("driver").play({
          name: "stand",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: 3, sway: 0 },
        }).node,
        AutoMovieMotionHumanChain.subject("guard").play({
          name: "guard",
          template: Court.guard,
          params: {
            opponent: "driver",
            protect: { type: "site", entity: moving.subject, site: "center" },
            gap,
            seconds: 3,
          },
        }).node,
      ],
    },
  });
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  const take: AutoMovieMotionHumanPerformance = result.value;
  const end: number = take.segments("guard")[0]!.end;
  const root = take.pose("guard");
  const opponent = take.pose("driver");
  const bones = take.bones("guard");
  assert.ok(root(0).root!.translation.x < -0.4);
  assert.ok(root(end).root!.translation.x > 0.4);
  for (const t of [end * 0.4, end * 0.7, end]) {
    const actor: IAutoMovieRigidTransform["position"] = root(t).root!.translation;
    const target: IAutoMovieVector3 = opponent(t).root!.translation;
    const direction: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x: target.x - actor.x, y: 0, z: target.z - actor.z,
    });
    for (const bone of ["hips", "chest"] as const) {
      const heading: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        bones(t)[AutoMovieEngineBoneIndex[bone]]!.worldRotation,
        { x: 0, y: 0, z: 1 },
      );
      assert.ok(
        AutoMovieEngineVector3.dot(direction, heading) > 0.8,
        bone + " faces the attacker when the protected point moves",
      );
    }
  }
});

/**
 * Pin the planted broadcast of a ball from the displayed chest-pass grip.
 *
 * Scenarios:
 * 1. A right-hand stock ball releases on the stroke, with both arms present
 *    and both plants kept, at neutral and half pace.
 * 2. The release origin is read from the posed grip. Its offset centre is
 *    ahead of the shoulders by 0.76 arm lengths, with a fixed recorded aim.
 * 3. In playback the displayed ball centre reaches the aim 0.42 s after
 *    release, before any impact, and repeats after seeking back.
 * 4. The same seed replays the launch. A loose ball is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the planted delivery, release from the displayed grip, timed flight and refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Prepare Court.chestPass directly at two paces, resolve its displayed bones and read the released prop through Performance.
 * @evidence contracts/development/testing.md#independent-expectations Entry heel and ball sites pin both soles. The entered rigid hand attachment, authored shoulder-relative reach and world target give separate release and flight expectations.
 */
describe("sport court chest pass template plan", () => {
  test("Pin the planted broadcast of a ball from the displayed chest-pass grip", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const ball = stockCourtBall();
    const params: Court.IChestPass = {
      prop: ball.subject,
      at: { x: 0, y: 1.32, z: 2.2 },
    };
    const [shape] = ball.shapes ?? [];
    if (shape?.kind !== "sphere") throw new Error("Expected a basketball sphere");
    const localCentre: IAutoMovieVector3 = shape.transform.position;
    const entry = motionActionContext(body, params).entry;
    const palm = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "palm",
    )(entry.pose);
    const entryCentre = AutoMovieEngineVector3.addScaled(
      palm.point,
      palm.normal,
      shape.radius,
    );
    const heldFrame: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.subtract(entryCentre, localCentre),
      rotation: ball.frame.rotation,
    };
    const held: motionActionContext.IOptions = {
      offset: 3,
      seed: "court-pass",
      holds: { right: ball.subject },
      props: [{ ...ball, frame: heldFrame }],
    };
    const beats = [
      ["ready", 0.37],
      ["strokeStart", 0.37],
      ["stroke", 0.61],
      ["strokeEnd", 0.83],
      ["relax", 1.68],
    ] as const;
    const soles = (["heelLeft", "ballLeft", "heelRight", "ballRight"] as const)
      .map((name) => {
        const frame = body.surfaces.sockets[name];
        return {
          name,
          bone: frame.bone,
          index: AutoMovieEngineBoneIndex[frame.bone],
          place: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(frame),
        };
      });
    const bones = body.poseResolution.prepareBones([
      "rightHand",
      "leftUpperArm",
      "rightUpperArm",
      ...soles.map(({ bone }) => bone),
    ]);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    function wrist(shown: IAutoMovieResolvedBones): IAutoMovieRigidTransform {
      const hand = shown[AutoMovieEngineBoneIndex.rightHand]!;
      return { position: hand.worldPosition, rotation: hand.worldRotation };
    }
    for (const pace of [1, 0.5]) {
      const context = motionActionContext(
        body,
        { ...params, manner: { pace } },
        held,
      );
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(Court.chestPass(context));
      assert.deepEqual(plan.decisive, "stroke", "decisive stroke");
      assert.deepEqual(plan.events.map(({ name }) => name), [...beats.map(([name]) => name), "gazeOn", "settled"], "pass event order");
      for (const [index, [name, time]] of beats.entries())
        assert.ok(nclose(plan.events[index]!.time, time / pace, 1e-9), name);
      assert.ok(nclose(plan.end, 2.02 / pace, 1e-9), "recovery end");
      assert.deepEqual(plan.tracks.flatMap((track) =>
          track.type === "limb" && track.limb.endsWith("Arm") ? [track.limb] : [],
        ), ["leftArm", "rightArm"], "both arms deliver");
      assert.deepEqual(plan.interrupts.stageCatch?.[0]?.window, { start: "stroke", end: 1 }, "catch cut opens on release");

      const grips = plan.contacts.filter(({ kind }) => kind === "grip");
      assert.deepEqual(grips.map(({ part }) => part), ["rightHand"], "only the entered hand carries the ball");
      assert.ok(nclose(grips[0]!.end * plan.end, 0.61 / pace, 1e-9), "grip closes its window on release");
      assert.deepEqual(plan.launches.map(({ prop }) => prop), [ball.subject], "one released ball");
      const launch: IAutoMovieMotionPropLaunch = plan.launches[0]!;
      if (launch.sphere === undefined) throw new Error("Expected spherical flight");
      assert.ok(nclose(launch.time, 0.61 / pace, 1e-9), "action-local release");

      const entered = bones.map(context.entry.pose);
      const attachment = AutoMovieEngineRigidTransform.prepareRelative(
        wrist(entered),
      )(heldFrame);
      const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
      const inputs = plan.inputs.map(({ target, delay }) => ({
        read: Frame.prepareSample(context, { target }),
        delay: delay ?? 0,
      }));
      function read(t: number): IAutoMovieResolvedBones {
        return bones.map(
          display(
            posture(
              t,
              inputs.map(({ read, delay }: (typeof inputs)[number]): IAutoMovieMotionFrameSample =>
                requireMotionValue(read(t - delay))),
              undefined,
              context.entry.posture,
            ),
          ),
        );
      }
      const releaseBones = read(launch.time);
      const released = AutoMovieEngineRigidTransform.prepareCompose(
        wrist(releaseBones),
      )(attachment);
      const contacts = soles.map(({ name, index, place }) => ({
        name,
        index,
        place,
        anchor: place(entered[index]!).point,
      }));
      for (const t of [
        0,
        0.185 / pace,
        0.37 / pace,
        launch.time,
        0.83 / pace,
        1.68 / pace,
        1.85 / pace,
        plan.end - Number.EPSILON * plan.end,
      ]) {
        const shown = t === launch.time ? releaseBones : read(t);
        for (const { name, index, place, anchor } of contacts) {
          const gap = AutoMovieEngineVector3.distance(
            place(shown[index]!).point,
            anchor,
          );
          assert.ok(gap <= AutoMovieEngineFilmTolerance.SLIP, `${name} holds its entered world contact at ${t} s (${gap} m)`);
        }
      }
      assert.ok(vclose(launch.point, released.position, 1e-6), "release starts from the displayed grip");
      const offset: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        released.rotation,
        launch.sphere.centre,
      );
      const centre: IAutoMovieVector3 = {
        x: launch.point.x + offset.x,
        y: launch.point.y + offset.y,
        z: launch.point.z + offset.z,
      };
      const left = releaseBones[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition;
      const right = releaseBones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
      const arm: number = body.measure.upperArm + body.measure.forearm;
      const expectedCentre: IAutoMovieVector3 = {
        x: (left.x + right.x) / 2,
        y: (left.y + right.y) / 2 - 0.25 * arm,
        z: (left.z + right.z) / 2 + 0.76 * arm,
      };
      assert.ok(vclose(centre, expectedCentre, 0.005), `the ball centre reaches the forward stroke key at pace ${pace}: ${JSON.stringify(centre)} vs ${JSON.stringify(expectedCentre)}`);
      assert.ok(launch.aim !== undefined &&
          "duration" in launch.aim &&
          vclose(launch.aim.point, params.at, 1e-9) &&
          nclose(launch.aim.duration, 0.42, 1e-9), "the launch carries the fixed aim and flight time to playback");
      read(plan.end);
      read(0);
      const replayed = AutoMovieEngineRigidTransform.prepareCompose(
        wrist(read(launch.time)),
      )(attachment);
      assert.ok(vclose(replayed.position, released.position, 1e-9), "release read is order independent");
      const repeated = requireMotionValue(Court.chestPass(context)).launches[0]!;
      assert.ok(vclose(repeated.point, launch.point, 1e-9) && vclose(repeated.velocity, launch.velocity, 1e-9), "the seed replays the launch");
    }
    const take: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "court-pass",
        performers: [
          {
            subject: "passer",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [
          { ...ball, held: { subject: "passer", side: "right", site: "grip" } },
        ],
        composition: AutoMovieMotionHumanChain.subject("passer").play({
          name: "ballSport",
          anchor: "pass",
          template: Court.chestPass,
          params,
        }).node,
      });
    const releaseTime: number = requireHumanValidation(take.time({ of: "pass", event: "stroke" }));
    const arrivalTime: number = releaseTime + 0.42;
    const flight: IAutoMovieMotionHumanPropFlight.IFlight | undefined =
      take.flights(ball.subject)[0];
    assert.ok(flight !== undefined &&
        nclose(flight.launch, releaseTime, 1e-9) &&
        arrivalTime < flight.end, "the ball is in its released flight through the aimed instant");
    const displayedBall: (t: number) => IAutoMovieRigidTransform =
      take.prop(ball.subject);
    function displayedCentre(t: number): IAutoMovieVector3 {
      const frame: IAutoMovieRigidTransform = displayedBall(t);
      return AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, localCentre),
      );
    }
    const reached: IAutoMovieVector3 = displayedCentre(arrivalTime);
    assert.ok(vclose(reached, params.at, 1e-6), "the displayed ball centre arrives at the recorded point");
    displayedCentre(releaseTime);
    assert.ok(vclose(displayedCentre(arrivalTime), reached, 1e-9), "the aimed arrival replays after seeking back to release");

    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(Court.chestPass(motionActionContext(body, params, { ...held, holds: {} })));
    assert.deepEqual([refusal.kind, refusal.axis], ["affordance", "prop"], "the adjacent loose ball is refused");
  });
});

/**
 * Prepare a one-hand court catch on the earlier launch's film clock.
 *
 * Scenarios:
 * 1. A tennis ball released at film second 4.25 reaches the right hand at
 *    4.60, after the source playing ends, and the capture keeps that launch.
 * 2. The preparation cue precedes the contact by 0.1 s. Both feet stay put
 *    and the standing cut opens when the hand finishes taking its momentum.
 * 3. A positive intercept without 0.1 s to prepare is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the two clocks, the source identity and the anticipation boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Plans one public court catch from a staged flight with a stock one-hand grip and reads its phases, cuts and custody.
 * @evidence contracts/development/testing.md#independent-expectations Film-time addition fixes the contact independently of the receiver's offset. The flight's displayed frame and source launch identity are supplied by the fixture, then checked against the plan's capture.
 */
describe("sport court stage catch template plan", () => {
  test("Prepare a one-hand court catch on the earlier launch's film clock", async () => {
    const body = await humanFixtureBody("m-average");
    const params: Court.IStageCatch = {
      partner: "pass",
      ball: "ball",
      hand: "right",
      intercept: 0.35,
    };
    const receiverOffset: number = 3.8;
    const filmContact: number = 4.6;
    const initial = motionActionContext(body, params, { offset: receiverOffset });
    const hand = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "grip", "flat")(
      initial.entry.pose,
    );
    const palm = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "palm", "flat")(
      initial.entry.pose,
    );
    const ball = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: params.ball,
      kind: "tennis",
    }));
    const shapes = ball.shapes();
    const [shape] = shapes;
    const site = ball.affordances.find(({ id }) => id === "grip");
    if (shape?.kind !== "sphere" || site === undefined)
      throw new Error("Expected a tennis sphere with a grip site");
    const centre = AutoMovieEngineVector3.addScaled(
      AutoMovieEngineVector3.add(palm.point, { x: 0, y: 0.12, z: 0.06 }),
      hand.normal,
      shape.radius,
    );
    const grip = AutoMovieArchetypeFrame.facing(
      centre,
      AutoMovieEngineVector3.scale(hand.normal, -1),
      hand.forward,
    );
    const rotation = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(
        grip.rotation,
        AutoMovieEngineQuaternion.inverse(site.frame.rotation),
      ),
    );
    const originOffset = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      shape.transform.position,
    );
    const origin = AutoMovieEngineVector3.subtract(centre, originOffset);
    const gravity: number = 9.80665;
    const speed: number = 0.3;
    function frame(filmSecond: number): IAutoMovieRigidTransform {
      const elapsed: number = filmSecond - filmContact;
      return {
        position: {
          ...origin,
          y: origin.y - gravity * elapsed ** 2 / 2,
          z: origin.z - speed * elapsed,
        },
        rotation,
      };
    }
    const launch: IAutoMovieMotionPropLaunch = {
      prop: params.ball,
      time: 0.25,
      point: frame(4.25).position,
      velocity: { x: 0, y: gravity * 0.35, z: -speed },
      rotation,
      sphere: { radius: shape.radius, centre: shape.transform.position },
    };
    const reader: IAutoMovieMotionHumanPropReader = {
      prop: {
        subject: params.ball,
        frame: frame(4.25),
        points: {},
        affordances: ball.affordances,
        shapes,
        body: ball.body,
      },
      frame,
      launchAt: (t: number) => t < 4.25 ? undefined : launch,
      flightApproach: (t: number, before: number): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> => ({
        success: true,
        value: before < 4.25
          ? undefined
          : { launch, frame: frame(t), before: frame(before), sample: frame },
      }),
    };
    const source: IAutoMovieMotionHumanPrepared = {
      ...preparedMotion.part({ launches: [launch] }),
      end: 0.3,
      interrupts: {},
    };
    const context: IAutoMovieMotionHumanActionContext<Court.IStageCatch> = {
      ...initial,
      action: (anchor: string) => {
        assert.deepEqual(anchor, params.partner, "named release");
        return {
          success: true,
          value: {
            subject: "passer",
            name: "throwObject",
            family: "throwObject",
            params: {},
            motion: source,
            offset: 4,
            entryTime: 4,
            end: 4.3,
          },
        };
      },
      prop: (subject: string) => {
        assert.deepEqual(subject, params.ball, "named ball");
        return reader;
      },
    };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(Court.stageCatch(context));
    assert.deepEqual(plan.decisive, "contact", "contact is decisive");
    for (const [name, at] of [
      ["prepare", 0.7],
      ["contact", 0.8],
      ["caught", 0.8],
    ] as const) {
      const event = plan.events.find((candidate) => candidate.name === name);
      assert.ok(event !== undefined && nclose(event.time, at, 1e-9), name);
    }
    assert.ok(nclose(plan.end, 1.95, 1e-9), "catch end");
    const secured = plan.events.find(({ name }) => name === "secured");
    assert.ok(secured !== undefined && secured.time > 0.8 && secured.time < plan.end, "the give follows contact");
    assert.deepEqual(plan.interrupts.stand?.[0]?.window, { start: "secured", end: 1 }, "standing cut opens at secured");
    for (const foot of ["leftFoot", "rightFoot"] as const)
      assert.ok(plan.contacts.some(({ part, kind, start, end }) => part === foot && kind === "plant" && start === 0 && end === 1), foot);
    assert.deepEqual(plan.holds.map(({ side }) => side), ["right"], "the named hand receives the ball");
    const hold = plan.holds[0]!;
    assert.ok(nclose(hold.start * plan.end + receiverOffset, filmContact, 1e-9) && hold.caught?.launch === launch && hold.caught.matches(frame(filmContact)), "custody starts at the original launch's interception");

    const late = Court.stageCatch({ ...context, offset: 4.51 });
    assert.equal(late.value, null);
    const finding = readMotionFinding(late);
    assert.deepEqual([finding.kind, finding.path], ["parameter", "intercept"], "insufficient lead before contact");
  });
});

describe("sport court catch moving", () => {
  /**
   * Seconds from the chest pass's release to the catch: the court pass fixture's
   * 0.4 s staging value, a 1.6 m pass at about 4 m/s.
   */
  const FLIGHT: number = 0.4;

  /**
   * A defender's reaction to the passer's release, seconds: a simple visual
   * reaction time of about 0.2 s (Welford 1980, Reaction Times, ch. 3).
   */
  const REACTION: number = 0.2;

  /**
   * A receiver running onto a chest pass catches it on the move, and a defender
   * reacts to the release by closing out on the catch.
   *
   * On the stock m-average bodies and stock basketball, an elite passer at the
   * origin facing +Z picks the ball up and chest-passes it to a point 1.6 m
   * ahead at chest height. The receiver runs 3 m across in front of the passer,
   * facing it, and arrives at that point as the ball does, catching it in both
   * hands over the run's last stride; then stands holding it. The defender,
   * beside the receiver's arrival, starts its closeout `REACTION` seconds after
   * the release and raises a high-hand contest at the ball.
   *
   * Scenarios:
   *
   * 1. The ball's play is the passer's pickup, its launch and the receiver's
   *    catch, which captures that launch.
   * 2. The receiver's catch contacts the ball `FLIGHT` seconds after the
   *    release, while its run is still carrying it.
   * 3. The defender's closeout starts `REACTION` seconds after the release.
   * 4. The receiver's caught hold starts at the capture and lasts through the
   *    run's end, into the stand that follows it.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the custody, run-relative capture, delayed closeout and the caught hold's span.
   * @evidence contracts/development/testing.md#behavioral-verification Place the prepared pickup, delivery, running receipt and closeout in one performance and read its displayed flight, segments and the ball's play.
   * @evidence contracts/development/testing.md#independent-expectations The custody order follows the three authored acts, and the release-relative intervals are the independently specified flight time and defender reaction.
   */
  test("A receiver running onto a chest pass catches it on the move, and a defender reacts to the release by closing out on the catch", async () => {
    const { ball, cast, chestPass, catchPlaying } = await stockCourtPassFixture();
    const catchAt: IAutoMovieVector3 = { x: 0, y: 1.33, z: 1.6 };
    const passer = chestPass(2.5, catchAt, 0.5);
    const receiver = AutoMovieMotionHumanChain.subject("receiver")
      // Hold the initial stance inside the wait so the synced run blends from it.
      .play({
        name: "stand",
        anchor: "ready",
        template: stockCourtPassFixture.standWithHeldBall,
        params: { hold: 0.25 },
      })
      .play({
        name: "run",
        anchor: "cut",
        template: AutoMovieMotionHumanGait.run,
        params: { to: { x: 0, y: 0, z: 2.1 }, pace: "run", face: 180 },
      })
      .over((overlay) => overlay.play(catchPlaying))
      .sync({ of: "pass", event: "stroke", align: "arrive", offset: FLIGHT })
      .play({
        name: "stand",
        template: stockCourtPassFixture.standWithHeldBall,
        params: { hold: 0.5 },
      });
    const defender = AutoMovieMotionHumanChain.subject("defender")
      // Hold the entry stance so the release-synced closeout can blend from it.
      .play({
        name: "stand",
        anchor: "defenderReady",
        template: stockCourtPassFixture.standWithHeldBall,
        params: { hold: 0.25 },
      })
      .play({
        name: "run",
        anchor: "closeout",
        template: AutoMovieMotionHumanGait.run,
        params: { to: { x: -0.7, y: 0, z: 2.4 }, pace: "run", face: 180 },
      })
      .sync({ of: "pass", event: "stroke", align: "start", offset: REACTION })
      .play({
        name: "ballSport",
        anchor: "contest",
        template: Court.highHandContest,
        params: { at: catchAt },
      })
      .play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 0.3 },
      });
    const take: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "court-moving",
        performers: [
          cast("passer", 0, 0, 0),
          cast("receiver", 3, 2.1, 180),
          cast("defender", -2.2, 3.4, 180),
        ],
        props: [ball],
        composition: passer.with(receiver, defender).node,
      });

    // 1.
    assert.deepStrictEqual(ballPossessions(take.play("ball")), ["hold:passer:false", "launch:passer", "hold:receiver:true"], "the pass's possession chain");

    // 2.
    const flight = take.flights("ball")[0]!;
    const cut: IAutoMovieMotionHumanSegment = take
      .segments("receiver")
      .find((segment) => segment.id === "cut")!;
    assertDeepClose(flight.capturedAt, flight.launch + FLIGHT, "the capture retains its exact launch-relative film second at the cut");
    assert.ok(flight.capturedAt !== undefined &&
        nclose(flight.capturedAt, flight.launch + FLIGHT, 1e-9) &&
        flight.capturedAt > cut.entryTime &&
        flight.capturedAt <= cut.end, `the catch is made on the run (${flight.capturedAt?.toFixed(3)} s, run ${cut.entryTime.toFixed(3)}-${cut.end.toFixed(3)} s)`);

    // 3.
    const closeout: IAutoMovieMotionHumanSegment = take
      .segments("defender")
      .find((segment) => segment.id === "closeout")!;
    assert.ok(nclose(closeout.entryTime, flight.launch + REACTION, 1e-9), `the defender reacts to the release (${closeout.entryTime.toFixed(3)} s after ${flight.launch.toFixed(3)} s)`);

    // 4.
    const caught = take.play("ball").events.find(
      (event) => event.kind === "hold" && event.caught,
    );
    assert.ok(caught?.kind === "hold" &&
        flight.capturedAt !== undefined &&
        nclose(caught.start, flight.capturedAt, 1e-9) &&
        caught.end >= cut.end, "the receiver holds the caught ball from the capture through the run's end");
  });
});

describe("sport defender facing placement", () => {
  const SUBJECT: string = "defender";

  const SEED: string = "defender";

  const ORIGIN: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const APPROACH: IAutoMovieVector3 = { x: 0, y: 0, z: 3 };

  const LATERAL: IAutoMovieVector3 = { x: 4, y: 0, z: 3 };

  const TARGET: IAutoMovieVector3 = { x: 0, y: 0, z: 11 };

  /**
   * A sideways walk preserves its incoming defender pose as facing changes.
   *
   * Scenarios:
   *
   * 1. The same approach leads into three sideways routes. At arrival the
   *    displayed hips stand over the authored point, as the rest-to-rest walk
   *    stops its pelvis over `to`, and the root faces the fixed subject, fixed
   *    yaw or travel heading respectively.
   * 2. Film playback either side of the placed entry preserves the root and
   *    both displayed hands. The walk starts from the same predecessor pose.
   */
  function facingPlacement(performer: IAutoMovieMotionHumanPerformer): void {
    const approach: AutoMovieMotionHumanChain =
      approachRun();
    const cases: readonly [IAutoMovieMotionHumanWalkFacing.IFacing | undefined, number][] = [
      [{ type: "toward", toward: TARGET }, Math.atan2(-4, 8) * 180 / Math.PI],
      [{ type: "yaw", yaw: 0 }, 0],
      [undefined, 90],
    ];
    const baseline = performance(performer, approach);
    const before = baseline.bones(SUBJECT);
    for (const [facing, yaw] of cases) {
      const take = performance(
        performer,
        approach.play(
          sidewaysWalk({
            to: LATERAL,
            ...(facing === undefined ? {} : { facing }),
          }),
        ),
      );
      const slide: IAutoMovieMotionHumanSegment = take.segments(SUBJECT)[1]!;
      assert.ok(nclose(slide.entryTime, baseline.end, 1e-9), "the approach ends at the same placed entry");
      const arrival = take.posture(SUBJECT)(slide.end);
      const headingError: number = arrival.yaw - yaw;
      const hips: IAutoMovieVector3 =
        take.bones(SUBJECT)(slide.end)[AutoMovieEngineBoneIndex.hips]!.worldPosition;
      const miss: number = Math.hypot(hips.x - LATERAL.x, hips.z - LATERAL.z);
      const turn: number = Math.abs(headingError - 360 * Math.round(headingError / 360));
      assert.ok(miss < 0.02 && turn < 10, `the walk reaches the authored point and faces the requested direction (${JSON.stringify(facing)}: ${miss} m off, ${turn} degrees off)`);
      checkJoin(take, slide.entryTime);
      const entry: number = slide.entryTime - 1e-4;
      const expected: IAutoMovieResolvedBones = before(entry);
      const observed: IAutoMovieResolvedBones = take.bones(SUBJECT)(entry);
      for (const index of ENTRY_BONES)
        assert.ok(vclose(observed[index]!.worldPosition, expected[index]!.worldPosition, 1e-8), "the facing option leaves predecessor playback unchanged");
    }
  }

  /**
   * A faster lateral fit after an approach lands its arrival on an authored cue.
   *
   * Scenarios:
   *
   * 1. On its own, the lateral walk covers the destination at both pace samples.
   * 2. The same two paces after the approach fit a common arrival cue. The fast
   *    walk takes less time and starts later, and both sample a continuous join.
   */
  function speedFit(performer: IAutoMovieMotionHumanPerformer): void {
    const atSlide: IAutoMovieMotionHumanPerformer = {
      ...performer,
      at: APPROACH,
    };
    const route: IAutoMovieVector3 = { x: 1.25, y: 0, z: 3 };
    const arrival: number = 12;
    const cues = { clock: [{ name: "receipt", time: arrival }] };
    const start = AutoMovieMotionHumanChain.subject(SUBJECT);
    const approach = approachRun();
    const starts: number[] = [];
    const left: IAutoMovieVector3 =
      performer.body.rest[AutoMovieEngineBoneIndex.leftFoot]!;
    const right: IAutoMovieVector3 =
      performer.body.rest[AutoMovieEngineBoneIndex.rightFoot]!;
    // The gait closes its footprints about the floor waypoint. At the authored
    // zero yaw the horizontal rest-foot midpoint is already in world axes.
    const expectedRootX: number = route.x - (left.x + right.x) / 2;
    const expectedRootZ: number = route.z - (left.z + right.z) / 2;

    for (const pace of [1, 1.6]) {
      const params = {
        to: route,
        facing: { type: "yaw", yaw: 0 } as const,
        manner: { pace },
      };
      const solo = performance(atSlide, start.play(sidewaysWalk(params)));
      const soloSlide: IAutoMovieMotionHumanSegment = solo.segments(SUBJECT)[0]!;
      const soloArrival: IAutoMovieMotionHumanPosture = solo.posture(SUBJECT)(
        soloSlide.end,
      );
      const miss: number = Math.hypot(
        soloArrival.root.x - expectedRootX,
        soloArrival.root.z - expectedRootZ,
      );
      assert.ok(miss < 0.02, `the stand-alone walk at pace ${pace} reaches the lateral target (miss ${miss} m)`);
      const placed = new AutoMovieMotionHumanPerformance({
        seed: SEED,
        performers: [performer],
        cues,
        composition: approach
          .play(sidewaysWalk(params))
          .sync({ of: "clock", event: "receipt", align: "arrive" }).node,
      });
      const slide: IAutoMovieMotionHumanSegment = placed.segments(SUBJECT)[1]!;
      assert.ok(nclose(requireHumanValidation(placed.time({ of: "slide", event: "arrive" })), arrival, 1e-6) &&
          nclose(slide.end, arrival, 1e-6), "the fitted walk arrives on the cue");
      checkJoin(placed, slide.entryTime);
      starts.push(slide.entryTime);
    }
    assert.ok(starts[1]! > starts[0]!, "the faster fit starts later");
  }

  /**
   * A standing defense can take over at the sprint's actual last footfall.
   *
   * Scenarios:
   *
   * 1. An early cut into standing lies in a flight gap from the sprint's actual
   *    ground contacts. Placement refuses it with the performer, successor and
   *    last-footfall alternative.
   * 2. Cutting at the named footfall continues the displayed pose, and the next
   *    walk begins from supported feet at the end of standing.
   */
  function takeoffSupport(person: IAutoMovieMotionHumanPerformer): void {
    const sprint: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      SUBJECT,
    ).play({
      name: "run",
      anchor: "approach",
      template: AutoMovieMotionHumanGait.run,
      params: { to: { x: 0, y: 0, z: 6 }, pace: "sprint" },
    });
    const full: IAutoMovieMotionHumanSegment =
      performance(person, sprint).segments(SUBJECT)[0]!;
    const windows: IAutoMovieMotionHumanPreparedContact[] = full.motion.contacts
      .filter(groundFoot)
      .sort((a, b) => a.start - b.start);
    assert.ok(windows.length > 0, "the sprint has ground support windows");
    let supportedUntil: number = windows[0]!.end;
    let share: number | undefined;
    for (const next of windows.slice(1)) {
      if (next.start - supportedUntil > 0.01) {
        share = (supportedUntil + next.start) / 2;
        break;
      }
      supportedUntil = Math.max(supportedUntil, next.end);
    }
    assert.ok(share !== undefined, "the sprint publishes a flight gap");
    const stand = {
      name: "stand",
      anchor: "set",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 0.3 },
    } as const;
    const airborne = performance(
      person,
      sprint.until({ type: "share", ratio: share }).play(stand),
    );
    assert.ok(
      airborne.errors.some((error): boolean =>
        error.kind === "cut" &&
        error.performer === SUBJECT &&
        error.act === "stand" &&
        error.instance === 1 &&
        error.axis === "cut" &&
        typeof error.value === "number" &&
        nclose(error.value, share, 1e-9) &&
        error.feasible?.kind === "alternatives" &&
        error.feasible.values.some((window) => window.includes("lastFootfall"))),
    );
    assert.ok(airborne.segments(SUBJECT).every(({ id }) => id !== "set"));

    const legal = performance(
      person,
      sprint
        .until({ type: "event", event: "lastFootfall" })
        .play(stand)
        .play(sidewaysWalk({ to: { x: 0, y: 0, z: 7 } })),
    );
    const [, set, recovery] = legal.segments(SUBJECT);
    assert.ok(set && recovery, "standing and recovery both play");
    const plant: number = requireHumanValidation(legal.time({ of: "approach", event: "lastFootfall" }));
    const feet = set.context.entry.feet;
    assert.ok(nclose(set.entryTime, plant, 1e-9) && (feet.left.planted || feet.right.planted), "the named cut happens at the real plant");
    checkJoin(legal, plant);
    assert.ok(nclose(recovery.entryTime, set.end, 1e-9) &&
        recovery.context.entry.feet.left.planted &&
        recovery.context.entry.feet.right.planted, "recovery begins with both feet planted at the preceding segment's end");
    checkJoin(legal, recovery.entryTime);
  }

  function approachRun(): AutoMovieMotionHumanChain {
    return AutoMovieMotionHumanChain.subject(SUBJECT).play({
      name: "run",
      anchor: "approach",
      template: AutoMovieMotionHumanGait.run,
      params: { to: APPROACH },
    });
  }

  function sidewaysWalk(
    params: IAutoMovieMotionHumanWalkParams,
  ): IAutoMovieMotionHumanPlaying<IAutoMovieMotionHumanWalkParams> {
    return {
      name: "walk",
      anchor: "slide",
      template: AutoMovieMotionHumanGait.walk,
      params,
    };
  }

  async function defender(): Promise<IAutoMovieMotionHumanPerformer> {
    return {
      subject: SUBJECT,
      body: await humanFixtureBody("m-average"),
      at: ORIGIN,
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
  }

  function performance(
    performer: IAutoMovieMotionHumanPerformer,
    composition: AutoMovieMotionHumanChain,
  ): AutoMovieMotionHumanPerformance {
    return new AutoMovieMotionHumanPerformance({
      seed: SEED,
      performers: [performer],
      composition: composition.node,
    });
  }

  function groundFoot(window: IAutoMovieMotionHumanPreparedContact): boolean {
    return (
      window.support.kind === "ground" &&
      (window.part === "leftFoot" || window.part === "rightFoot") &&
      (window.kind === "plant" || window.kind === "pivot")
    );
  }

  const ENTRY_BONES: readonly number[] = [
    AutoMovieEngineBoneIndex.hips,
    AutoMovieEngineBoneIndex.leftHand,
    AutoMovieEngineBoneIndex.rightHand,
    AutoMovieEngineBoneIndex.leftFoot,
    AutoMovieEngineBoneIndex.rightFoot,
  ];

  function checkJoin(take: AutoMovieMotionHumanPerformance, time: number): void {
    const bones = take.bones(SUBJECT);
    const before: IAutoMovieResolvedBones = bones(time - 1e-4);
    const after: IAutoMovieResolvedBones = bones(time + 1e-4);
    // A 15 m/s limb can travel 3 mm in the 0.2 ms window.
    for (const index of ENTRY_BONES)
      assert.ok(vclose(before[index]!.worldPosition, after[index]!.worldPosition, 0.003), "the displayed hip, hands and feet carry through the join");
  }

  /**
   * Verify the defender's placed walk, cue fit and standing recovery.
   *
   * Scenarios:
   *
   * 1. The approach joins three facing variants of a lateral walk.
   * 2. Both stand-alone pace samples reach the lateral route endpoint. After
   *    the approach the faster walk starts later for the same arrival cue.
   * 3. Standing refuses an airborne sprint cut and joins at the supported
   *    last footfall, before handing off to the recovery walk.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios distinguish the facing, pace and support choices on the placed film clock.
   * @evidence contracts/development/testing.md#behavioral-verification Public performance playback exposes the segment ends, cue times, displayed bones and foot contact windows used by the cases.
   * @evidence contracts/development/testing.md#independent-expectations The route coordinates, body rest frame, shared arrival cue and sprint footfall windows determine the expectations.
   */
  test("Verify the defender's placed walk, cue fit and standing recovery", async () => {
    const performer: IAutoMovieMotionHumanPerformer = await defender();
    facingPlacement(performer);
    speedFit(performer);
    takeoffSupport(performer);
  });
});

describe("sport stock court deflection", () => {
  /**
   * A staged catch follows the displayed defender and its reflected flight.
   *
   * Scenarios:
   *
   * 1. A reflection that still reaches the receiver is caught at the named
   *    interception in either declaration order.
   * 2. The raised left hand after the slide deflects a later, higher pass away from
   *    the receiver. Both declaration orders show the same path and reject the
   *    attempted catch because the reflected pass is out of reach. The catch
   *    reads the prepared flight of each placed observer.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios distinguish a reachable rebound from a high-hand deflection and require declaration-order parity for both.
   * @evidence contracts/development/testing.md#behavioral-verification Read the placed performances' flight, collider contacts and sampled props, then pass each observer's context to the public catch template to check its refusal.
   * @evidence contracts/development/testing.md#independent-expectations The authored intercept determines the catch time. The displayed defender must rebound both passes and the high pass must meet its raised left hand after the slide while missing the receiver.
   */
  test("A staged catch follows the displayed defender and its reflected flight", async () => {
    const { ball, cast, chestPass, receive, catchPlaying } =
      await stockCourtPassFixture();
    const catchParams = catchPlaying.params;
    const pass = chestPass(0.25, { x: 0, y: 1.33, z: 1.14 }, 0.1);
    const blocker = AutoMovieMotionHumanChain.subject("defender")
      .play({
        name: "walk",
        anchor: "slide",
        template: AutoMovieMotionHumanGait.walk,
        params: {
          to: { x: 0.25, y: 0, z: 1.02 },
          pace: "fast",
          facing: { type: "yaw", yaw: 180 },
          manner: { pace: 1.36 },
        },
      })
      .play({
        name: "ballSport",
        anchor: "contest",
        template: Court.highHandContest,
        params: {
          at: { x: 0, y: 1.85, z: 0.2 },
          manner: { pace: 1.2 },
        },
      })
      .play({
        name: "stand",
        anchor: "recover",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 0.5 },
      });
    const observing = AutoMovieMotionHumanChain.subject("receiver").play({
      name: "stand",
      anchor: "target",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 3 },
    });
    const crowded = [
      cast("passer", 0, 0, 0),
      cast("receiver", 0, 1.57, 180),
      cast("defender", 0.75, 1.02, 180),
    ];
    function contestedTake(
      delivery: typeof pass,
      receiver: typeof observing,
      receiverFirst: boolean,
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "court-witness",
        performers: crowded,
        props: [ball],
        composition: delivery.with(
          ...(receiverFirst ? [receiver, blocker] : [blocker, receiver]),
        ).node,
      });
    }

    const reflected = [false, true].map((receiverFirst) =>
      contestedTake(pass, receive, receiverFirst),
    );
    const reflectionSamples: IAutoMovieVector3[][] = [];
    for (const take of reflected) {
      const flight = take.flights("ball")[0]!;
      const prop = take.prop("ball");
      const arrival: number = flight.launch + catchParams.intercept;
      assert.ok(flight.contact?.struck.kind === "person" &&
          flight.contact.struck.subject === "defender" &&
          flight.contact.outcome === "bounce" &&
          flight.end < arrival &&
          flight.capturedAt !== undefined &&
          nclose(flight.capturedAt, arrival, 1e-10), "the staged catch takes the reachable reflection at the named time");
      reflectionSamples.push(
        [0.3, 0.4].map((after) => prop(flight.launch + after).position),
      );
    }
    assert.ok(reflectionSamples[0]!.every((position, index) =>
        vclose(position, reflectionSamples[1]![index]!, 1e-10),
      ), "the reflected catch sees the same ball in either declaration order");

    // Give the defender time to raise a hand after the slide and send the ball
    // through that hand's height. The low pass above meets the arm on the way in.
    const highPass = chestPass(0.8, { x: 0, y: 1.62, z: 1.14 }, 0.1);
    const blocked = contestedTake(highPass, observing, false);
    const reordered = contestedTake(highPass, observing, true);
    const strike = blocked.flights("ball")[0]!;
    const secondStrike = reordered.flights("ball")[0]!;
    const struck = strike.contact?.struck;
    const defender = blocked.segments("defender");
    assert.ok(struck?.kind === "person" &&
        struck.subject === "defender" &&
        /^left(Hand|Thumb|Index|Middle|Ring|Little)/.test(struck.bone) &&
        strike.contact?.outcome === "bounce" &&
        strike.end > blocked.segments("defender")[0]!.end &&
        strike.end < strike.launch + catchParams.intercept, "the raised left hand deflects the pass after the slide " +
        JSON.stringify({
          struck,
          outcome: strike.contact?.outcome,
          launch: strike.launch,
          contact: strike.end,
          segments: defender.map(({ name, entryTime, end, offset }) =>
            ({ name, entryTime, end, offset }),
          ),
        }));
    assert.ok(nclose(secondStrike.launch, strike.launch, 1e-10) &&
        nclose(secondStrike.end, strike.end, 1e-10) &&
        struck?.kind === "person" &&
        secondStrike.contact?.struck.kind === "person" &&
        secondStrike.contact.struck.subject === struck.subject &&
        secondStrike.contact.struck.bone === struck.bone, "declaration order preserves the actual release and deflection");
    const blockedBall = blocked.prop("ball");
    const reorderedBall = reordered.prop("ball");
    for (const seconds of [0.1, 0.2, 0.3])
      assert.ok(vclose(
          blockedBall(strike.launch + seconds).position,
          reorderedBall(strike.launch + seconds).position,
          1e-10,
        ), "the sampled deflected route keeps its film position in either declaration order");
    for (const take of [blocked, reordered]) {
      const context = take
        .segments("receiver")
        .find((item) => item.id === "target")!.context;
      const source = context.action(catchParams.partner);
      assert.ok(source.success);
      const flight = take.flights("ball")[0]!;
      assert.ok(source.value.motion.launches.some((launch) => launch === flight.published), "the settled action and the displayed flight retain the same launch");
      const declined = Court.stageCatch({ ...context, params: catchParams });
      assert.equal(declined.value, null);
      const finding = readMotionFinding(declined);
      assert.equal(finding.kind, "reach");
      assert.equal(finding.path, "partner");
      assert.equal(finding.value, catchParams.partner);
      assert.ok(finding.reason.includes("beyond the arms"));
    }
  });
});

describe("sport court high hand contest plan", () => {
  /**
   * Prepare the planted finish of a closeout on its bilateral contest clock.
   *
   * Scenarios:
   * 1. On the neutral animated stance, both feet keep their plants and both
   *    palms face forward with fingers up at their raised keys.
   * 2. With an aim point and half pace, the same keys and cuts occur on the
   *    doubled action clock.
   * 3. Zero pace is refused before the reach is fit.
   */
  test("Prepare the planted finish of a closeout on its bilateral contest clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const beats = [
      ["ready", 0.34],
      ["strokeStart", 0.34],
      ["stroke", 0.89],
      ["strokeEnd", 1.11],
      ["relax", 1.35],
    ] as const;
    for (const [params, tempo] of [
      [{}, 1],
      [{ manner: { pace: 0.5 }, at: { x: 0, y: 1.8, z: 2 } }, 2],
    ] as const) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(Court.highHandContest(
        motionActionContext(body, params, { offset: 3 }),
      ));
      assert.deepStrictEqual(motion.events.map(({ name }) => name), beats.map(([name]) => name), "contest event order");
      beats.forEach(([name, time], index) => {
        assert.ok(nclose(motion.events[index]!.time, time * tempo), name);
      });
      assert.ok(nclose(motion.end, 1.69 * tempo), "contest end");
      assert.deepStrictEqual(motion.decisive, "stroke", "peak contest");
      assert.deepStrictEqual([motion.holds, motion.launches, motion.flights], [[], [], 0], "no transfer or flight");
      for (const side of ["left", "right"] as const) {
        const limb = `${side}Arm` as const;
        const foot = `${side}Foot` as const;
        assert.ok(motion.contacts.some(
            ({ part, kind, start, end, support }) =>
              part === foot &&
              kind === "plant" &&
              start === 0 &&
              end === 1 &&
              support.kind === "ground",
          ), `${foot} stays planted`);
        const track = motion.tracks.find(
          (candidate) => candidate.type === "limb" && candidate.limb === limb,
        );
        if (track?.type !== "limb") throw new Error(`Expected ${limb} track`);
        assert.ok(track.start === 0 && track.end === motion.end, `${limb} contests and returns`);
        const palm =
          body.surfaces.sockets[side === "left" ? "palmLeft" : "palmRight"];
        for (const [phase, seconds] of [beats[0], beats[2], beats[4]]) {
          const key: number = track.rotation.times.findIndex((time) =>
            nclose(time, seconds * tempo),
          );
          if (key < 0) throw new Error(`Expected ${limb} key at ${phase}`);
          const [x, y, z, w] = track.rotation.origins!.slice(
            4 * key,
            4 * key + 4,
          );
          const rotation: IAutoMovieQuaternion = { x: x!, y: y!, z: z!, w: w! };
          assert.ok(AutoMovieEngineQuaternion.rotateVector(rotation, palm.normal).z >
              Math.SQRT1_2 &&
              AutoMovieEngineQuaternion.rotateVector(rotation, palm.forward!).y >
                Math.SQRT1_2, `${side} palm faces forward with fingers up at ${phase}`);
        }
      }
      for (const next of ["stand", "walk", "ballSport", "stageCatch"] as const) {
        assert.deepStrictEqual(motion.interrupts[next]?.map(({ window }) => window), [{ start: next === "stageCatch" ? "stroke" : "relax", end: 1 }], next);
      }
    }
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(Court.highHandContest(motionActionContext(body, { manner: { pace: 0 } })));
    assert.deepEqual([refusal.kind, refusal.axis], ["parameter", "manner.pace"], "zero pace is inadmissible");
  });
});

/**
 * Dribble a held ball on the authored cadence and take each rebound back.
 *
 * Scenarios:
 *
 * 1. Three bounces at a 0.6 s period with 0.25 s on the ball: the first push
 *    follows a gather of one bounce's time, each release falls `contact` after
 *    its push and each later push a bounce after the release, and the last
 *    rebound is held `contact` before the end. The plan launches the ball
 *    once per bounce and `release1` is decisive.
 * 2. Played, the hand holds the ball from the entry, launches it and holds it
 *    again after each bounce: the ball returns into the hand three times.
 * 3. A whole count below 1, a non-positive period, a contact that fills the
 *    period, a negative stroke and a ball held in both hands are refused on
 *    their axes.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the dribble's clock, its custody and each documented refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Court.dribble is prepared on a fixture context and played in a Performance whose ball custody is read.
 * @evidence contracts/development/testing.md#independent-expectations The instants follow from the authored period and contact alone, and the custody sequence from the count.
 */
describe("sport court dribble", () => {
  test("Dribble a held ball on the authored cadence and take each rebound back", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const ball = stockCourtBall();
    const [shape] = ball.shapes ?? [];
    if (shape?.kind !== "sphere") throw new Error("Expected a basketball sphere");
    const params = {
      ball: ball.subject,
      hand: "right",
      count: 3,
      period: 0.6,
      contact: 0.25,
      palm: { x: -0.25, y: 0.1, z: 0.25 },
      stroke: 0.12,
    } as const;
    const entry = motionActionContext(body, params).entry;
    const palm = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "palm")(entry.pose);
    const held: motionActionContext.IOptions = {
      holds: { right: ball.subject },
      props: [
        {
          ...ball,
          frame: {
            position: AutoMovieEngineVector3.subtract(
              AutoMovieEngineVector3.addScaled(palm.point, palm.normal, shape.radius),
              shape.transform.position,
            ),
            rotation: ball.frame.rotation,
          },
        },
      ],
    };
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(Court.dribble(
      motionActionContext(body, params, held),
    ));
    const at = (name: string): number => {
      const event = motion.events.find((candidate) => candidate.name === name);
      assert.ok(event !== undefined, `${name} is an event`);
      return event.time;
    };
    const bounce: number = params.period - params.contact;
    for (let i = 1; i <= params.count; ++i) {
      assert.ok(nclose(at(`push${i}`), i * params.period - params.contact, 1e-9), `push${i}`);
      assert.ok(nclose(at(`release${i}`), i * params.period, 1e-9), `release${i}`);
    }
    assert.ok(nclose(at("held"), params.count * params.period + bounce, 1e-9), "held");
    assert.ok(nclose(motion.end, (params.count + 1) * params.period, 1e-9), "end");
    assert.deepEqual(motion.decisive, "release1", "decisive");
    assert.deepEqual(motion.launches.length, params.count, "one launch per bounce");

    const take = new AutoMovieMotionHumanPerformance({
      seed: "court-dribble",
      performers: [
        {
          subject: "p",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [{ ...ball, held: { subject: "p", side: "right", site: "grip" } }],
      composition: AutoMovieMotionHumanChain.subject("p").play({
        name: "dribble",
        template: Court.dribble,
        params,
      }).node,
    });
    assert.deepEqual(
      ballPossessions(take.play(ball.subject)),
      ["hold:p:false", ...Array.from({ length: params.count }, () => ["launch:p", "hold:p:false"]).flat()],
      "the hand takes every rebound back",
    );

    for (const [change, axis] of [
      [{ count: 0 }, "count"],
      [{ period: 0 }, "period"],
      [{ contact: params.period }, "contact"],
      [{ stroke: -0.1 }, "stroke"],
    ] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(Court.dribble(motionActionContext(body, { ...params, ...change }, held)));
      assert.deepEqual([refusal.kind, refusal.axis], ["parameter", axis], axis);
    }
    const twoHands: ReturnType<typeof readMotionFinding> = readMotionFinding(Court.dribble(motionActionContext(body, params, {
      ...held,
      holds: { left: ball.subject, right: ball.subject },
    })));
    assert.deepEqual([twoHands.kind, twoHands.axis], ["parameter", "hand"], "a two-handed hold");
  });
});
