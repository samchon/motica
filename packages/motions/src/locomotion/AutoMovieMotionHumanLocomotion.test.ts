import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeBicycle,
  AutoMovieArchetypeTransitionRack,
} from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineEntity,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineNavigationMesh,
  AutoMovieEngineQuaternion,
  AutoMovieEngineSpace,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanInterruptRow,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanVariationProfile,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAquatic,
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanLocomotion,
  AutoMovieMotionHumanNavigation,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionVehicle,
} from "../index";
import { motionHumanBody } from "../internal/test/human/motionHumanBody";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { vehicleEntities } from "../internal/test/motions/vehicleEntities";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/**
 * Prepare each public locomotion variant and read its authored timing.
 *
 * Scenarios:
 *
 * 1. A walker and a runner depart after a wait and settle by the deadline.
 *    A backward run has a flight interval and uses the same fixed clock.
 * 2. A stepped turn emits an arrival. An unchanged heading has no footfall.
 * 3. Each direction of a shuffle moves the foot on that side first.
 * 4. A crouch-walk travels lower than its waiting stance, settles by its
 *    deadline and refuses a zero pelvis drop.
 * 5. A bent route holds its intermediate stance until the requested restart.
 * 6. The navigation walk leaves the blocked chord to pass an obstacle.
 *    The route command refuses a walk with coincident endpoints.
 */
describe("locomotion template plan", () => {
  /** Prepare a real detour and read how its waypoints affect the gait. */
  function navigateAroundObstacle(body: IAutoMovieMotionHumanBody): void {
    const mesh: ReturnType<typeof AutoMovieEngineNavigationMesh.prepare> =
      AutoMovieEngineNavigationMesh.prepare({
        area: {
          outer: AutoMovieEngineSpace.footprintRing([
            { x: -4, y: 0, z: -2 },
            { x: 4, y: 0, z: -2 },
            { x: 4, y: 0, z: 8 },
            { x: -4, y: 0, z: 8 },
          ]),
          holes: [],
        },
        obstacles: [
          {
            footprint: [
              { x: -1, y: 0, z: 2 },
              { x: 1, y: 0, z: 2 },
              { x: 1, y: 0, z: 4 },
              { x: -1, y: 0, z: 4 },
            ],
          },
        ],
        radius: 0.5,
        height: 2,
      });
    if (!mesh.success) assert.fail(JSON.stringify(mesh.errors));
    assert.ok(mesh.value);
    const params: AutoMovieMotionHumanLocomotion.INavigate = {
      mesh: mesh.value,
      from: { x: 0, y: 0, z: 0 },
      to: { x: 0, y: 0, z: 6 },
      wait: 0.4,
      seconds: 10,
      hold: 0.2,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLocomotion.INavigate> =
      motionActionContext(body, params, { at: params.from });
    const placed = AutoMovieMotionHumanLocomotion.navigate(context);
    assert.ok(placed.success);
    const motion: IAutoMovieMotionHumanPrepared = placed.value;
    fixedWindow("navigation", motion, 0.4, 10.4, 10.6);
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const detours: boolean = motion.events.some(({ name, time }): boolean => {
      if (!/HeelStrike\d+$/.test(name)) return false;
      const root: IAutoMovieVector3 =
        read(time, [], undefined, context.entry.posture).root;
      return root.z > 2 && root.z < 4 && Math.abs(root.x) > 1;
    });
    assert.ok(detours, "travel passes beside the obstacle");
    const blocked = { x: 0, y: 0, z: 3 };
    const attempted = AutoMovieMotionHumanLocomotion.navigate({
      ...context,
      params: { ...params, to: blocked },
    });
    assert.ok(!attempted.success);
    assert.deepEqual(attempted.errors.map(({ kind, axis, location, severity }) => ({
      kind, axis, point: location?.point, severity,
    })), [{ kind: "reach", axis: "to", point: blocked, severity: "error" }]);
    assert.equal(attempted.errors[0]?.source?.domain, "route");
    assert.ok(attempted.value !== null && attempted.value.events.every((event) => event.name !== "arrive"));
    const coincident = AutoMovieMotionHumanNavigation.walkPath({
      mesh: mesh.value,
      from: params.from,
      to: params.from,
    });
    assert.ok(!coincident.success);
    assert.equal(coincident.value?.type, "unavailable");
    assert.equal(coincident.errors[0]?.kind, "stationary");
    assert.deepEqual(coincident.errors.map((error) => error.path), ["$input.path"]);
  }

  type Foot = "leftFoot" | "rightFoot";

  /** A named event in action seconds. */
  function second(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    return motion.events.find((event): boolean => event.name === name)!.time;
  }

  /** Read a foot's declared ground plant at an interior second. */
  function bears(
    motion: IAutoMovieMotionHumanPrepared,
    time: number,
    foot: Foot,
  ): boolean {
    const share: number = time / motion.end;
    return motion.contacts.some(
      (contact: IAutoMovieMotionHumanPreparedContact): boolean =>
        contact.part === foot &&
        (contact.kind === "plant" || contact.kind === "pivot") &&
        contact.support.kind === "ground" &&
        contact.start <= share && share < contact.end,
    );
  }

  /** A level floor target with +Z heading. */
  function floor(x: number, z: number): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: {
        position: { x, y: 0, z },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
  }

  /** The film offset and occurrence tempo leave these local seconds unchanged. */
  function fixedWindow(
    name: string,
    motion: IAutoMovieMotionHumanPrepared,
    move: number,
    deadline: number,
    end: number,
  ): void {
    const stand: IAutoMovieMotionHumanInterruptRow | undefined =
      motion.interrupts.stand?.[0];
    assert.ok(nclose(second(motion, "move"), move, 1e-9) &&
        nclose(second(motion, "hold"), deadline, 1e-9) &&
        nclose(motion.end, end, 1e-9) &&
        stand?.window.start === 1 &&
        stand.window.end === 1, `${name} keeps its clock and offers a stand at its settled end`);
  }

  /** Read a propagated typed refusal without matching its message. */
  function refuses(
    label: string,
    axis: string,
    prepare: () => ReturnType<typeof AutoMovieMotionHumanLocomotion.travel>,
  ): void {
    const failure: IAutoMovieMotionError = readMotionFinding(prepare());
    assert.deepEqual([failure.kind, failure.axis], ["parameter", axis], label);
  }

  test("Prepare each public locomotion variant and read its authored timing", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const options: motionActionContext.IOptions = { offset: 3, tempo: 1.1 };
    for (const mode of ["walk", "run", "backpedal"] as const) {
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanLocomotion.travel(
          motionActionContext<AutoMovieMotionHumanLocomotion.ITravel>(
            body,
            {
              mode,
              path: [{ x: 0, y: 0, z: mode === "backpedal" ? -4 : 4 }],
              ...(mode === "backpedal" ? { speed: 2.4 } : {}),
              wait: 0.4,
              seconds: 8,
              hold: 0.2,
            },
            options,
          ),
        ));
      fixedWindow(mode, motion, 0.4, 8.4, 8.6);
      assert.ok(motion.events.some(
          ({ name, time }): boolean =>
            /HeelStrike\d+$/.test(name) && time > 0.4 && time <= 8.4,
        ) &&
          bears(motion, 8.5, "leftFoot") &&
          bears(motion, 8.5, "rightFoot"), `${mode} schedules numbered footfalls in the travel window`);
      if (mode === "backpedal")
        assert.ok(motion.contacts.some(({ end }): boolean => {
            const after: number = motion.end * end + 1e-6;
            return (
              after > 0.4 &&
              after < 8.4 &&
              !bears(motion, after, "leftFoot") &&
              !bears(motion, after, "rightFoot")
            );
          }), "the fast backpedal schedules a flight");
    }

    const turn: AutoMovieMotionHumanLocomotion.ITurnInPlace = {
      facing: { type: "yaw", yaw: 90 },
      wait: 0.4,
      seconds: 5,
      hold: 0.2,
    };
    const turned: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanLocomotion.turnInPlace(
        motionActionContext(body, turn, options),
      ));
    fixedWindow("turn", turned, 0.4, 5.4, 5.6);
    assert.ok(second(turned, "arrive") > 0.4 && second(turned, "arrive") <= 5.4, "the stepped turn arrives during travel");
    const still: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanLocomotion.turnInPlace(
        motionActionContext<AutoMovieMotionHumanLocomotion.ITurnInPlace>(
          body,
          { ...turn, facing: { type: "yaw", yaw: 0 } },
          options,
        ),
      ));
    assert.ok(!still.events.some(({ name }): boolean => /HeelStrike|arrive/.test(name)) &&
        bears(still, 3, "leftFoot") &&
        bears(still, 3, "rightFoot"), "the unchanged heading holds both feet and publishes no landing");
    refuses("short turn", "end", () =>
      AutoMovieMotionHumanLocomotion.turnInPlace(
        motionActionContext(body, { ...turn, seconds: 0.01 }, options),
      ),
    );

    for (const first of ["leftFoot", "rightFoot"] as const) {
      const follow: Foot = first === "leftFoot" ? "rightFoot" : "leftFoot";
      const shuffle: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanLocomotion.sideShuffle(
          motionActionContext(
            body,
            {
              travel: { x: first === "leftFoot" ? 0.15 : -0.15, y: 0, z: 0 },
              leadSeconds: 0.15,
              followSeconds: 0.2,
              hold: 0.1,
            },
            options,
          ),
        ));
      assert.ok(nclose(second(shuffle, "follow"), 0.15, 1e-9) &&
          nclose(second(shuffle, "step1"), 0.35, 1e-9) &&
          nclose(shuffle.end, 0.45, 1e-9) &&
          shuffle.decisive === "step1" &&
          !bears(shuffle, 0.075, first) &&
          bears(shuffle, 0.075, follow) &&
          bears(shuffle, 0.25, first) &&
          !bears(shuffle, 0.25, follow) &&
          bears(shuffle, 0.4, first) &&
          bears(shuffle, 0.4, follow), `shuffle toward ${first} plants in the authored order`);
    }

    const low: AutoMovieMotionHumanLocomotion.ICrouchWalk = {
      target: floor(0, 2),
      pelvis: -0.12,
      wait: 0.4,
      seconds: 6,
      hold: 0.2,
    };
    const approach: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLocomotion.ICrouchWalk> =
      motionActionContext(body, low, options);
    const crouched: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanLocomotion.crouchWalk(approach));
    const arrival: number = second(crouched, "arrive");
    const readCrouch: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, crouched);
    const midTravel: number = (0.4 + arrival) / 2;
    fixedWindow("crouch-walk", crouched, 0.4, 6.4, 6.6);
    assert.ok(readCrouch(midTravel, [], undefined, approach.entry.posture).root.y <
        readCrouch(0.2, [], undefined, approach.entry.posture).root.y - 0.01, "the body travels lower than its waiting posture");
    assert.ok(arrival > 0.4 &&
        arrival <= 6.4 &&
        bears(crouched, 6.5, "leftFoot") &&
        bears(crouched, 6.5, "rightFoot"), "the crouch-walk emits a final arrival and keeps both feet at rest");
    refuses("no crouch displacement", "pelvis", () =>
      AutoMovieMotionHumanLocomotion.crouchWalk(
        motionActionContext(body, { ...low, pelvis: 0 }, options),
      ),
    );

    const route: AutoMovieMotionHumanLocomotion.IRouteWithStop = {
      stop: floor(0, 2),
      target: floor(2, 2),
      arrivalFacing: "path",
      firstSeconds: 8,
      secondSeconds: 5,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLocomotion.IRouteWithStop> =
      motionActionContext(body, route, options);
    const stopped: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanLocomotion.routeWithStop(context));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, stopped);
    const before: IAutoMovieVector3 = read(
      7,
      [],
      undefined,
      context.entry.posture,
    ).root;
    const resumed: IAutoMovieVector3 = read(
      8,
      [],
      undefined,
      context.entry.posture,
    ).root;
    assert.ok(nclose(second(stopped, "resume"), 8, 1e-9) &&
        nclose(stopped.end, 13, 1e-9) &&
        bears(stopped, 7, "leftFoot") &&
        bears(stopped, 7, "rightFoot") &&
        nclose(before.x, resumed.x, 1e-6) &&
        nclose(before.z, resumed.z, 1e-6) &&
        second(stopped, "arrive") > 8 &&
        second(stopped, "arrive") <= 13, "the body waits on both feet until the fixed restart cue");
    const refused: ReturnType<typeof AutoMovieMotionHumanLocomotion.routeWithStop> = AutoMovieMotionHumanLocomotion.routeWithStop({
      ...context,
      params: { ...route, secondSeconds: 0.01 },
    });
    assert.equal(refused.success, false);
    assert.equal(refused.errors[0]?.axis, "to");
    assert.ok(refused.value);
    assert.ok(refused.value.events.some(({ name }) => /HeelStrike\d+$/.test(name)));
    assert.ok(!refused.value.events.some(({ name }) => name === "arrive" || name === "resume"));
    assert.ok(
      bears(refused.value, refused.value.end - 1e-6, "leftFoot") &&
      bears(refused.value, refused.value.end - 1e-6, "rightFoot"),
      "a refused departure retains the completed first leg and its settled plants",
    );
    navigateAroundObstacle(body);
  });
});

/**
 * Verify the bicycle leg and the athletic entry states of a triathlon.
 *
 * Scenarios:
 *
 * 1. The moving and stop-and-restart courses share the same finishing rack
 *    and wheel travel, and the mounted rider follows the saddle.
 * 2. A rising and turning seat carries its seat-local contact through
 *    repeated and reversed reads independently of the prop root.
 * 3. Crawl strokes preserve immersion and refuse a direct handoff to a run.
 * 4. A run holds an independently landed entry through the wait and
 *    finishes with the stance centred on the route endpoint. The hip origin
 *    retains its body-specific offset and the entry and finish replay.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios describe the bicycle courses, seat-local carry and the entry states of the swim and run.
 * @evidence contracts/development/testing.md#behavioral-verification The vehicle, support, swim and travel APIs prepare the authored plans and expose their contacts and playback.
 * @evidence contracts/development/testing.md#independent-expectations Authored distances and speeds give the course times and wheel travel. Model geometry gives the saddle, rack and standing ankle offsets. The route and moving seat give independent world targets.
 */
describe("sport aquatic triathlon closeout", () => {
  const SUBJECT: string = "athlete";

  const BIKE_START: number = 12;

  const BIKE_LENGTH: number = 8;

  const FIRST_RACK: IAutoMovieVector3 = { x: 2, y: 0, z: 3 };

  const SADDLE_SETBACK: number = 0.135;

  /**
   * Pin the bicycle, mounted support and equipment through the course clock.
   *
   * Scenarios:
   *
   * 1. The same road bicycle covers two four-metre legs. The alternate
   *    course brakes to a stop between legs, waits 1.5 s and restarts.
   *    Its placement, grip, pedal and wheel state hold throughout the wait.
   * 2. Both courses reach the same finishing rack frame and wheel travel.
   *    The already-mounted athlete retains the same contact on the saddle on either course, including out-of-order reads.
   */
  function bicycleLeg(body: IAutoMovieMotionHumanBody): void {
    const bicycle = requireArchetypeFixture(AutoMovieArchetypeBicycle.create({}, 7));
    const entity = {
      ...AutoMovieEngineEntity.fromModel(bicycle),
      id: "raceBike",
    };
    const vehicle = AutoMovieArchetypeBicycle.vehicle(bicycle);
    const saddleNose = bicycle.affordance("saddle").frame.translation;
    const entrySeat: IAutoMovieVector3 = {
      x: FIRST_RACK.x + saddleNose.x,
      y: FIRST_RACK.y + saddleNose.y,
      z: FIRST_RACK.z + saddleNose.z - SADDLE_SETBACK,
    };
    const saddleHeight: number = saddleNose.y;
    const rack = requireArchetypeFixture(AutoMovieArchetypeTransitionRack.create(
      { id: "finishRack", height: saddleHeight },
      7,
    ));
    const build = (stopped: boolean): IPlan => {
      const trajectory = vehicleEntities.plan({
        start: { x: FIRST_RACK.x, z: FIRST_RACK.z, heading: 0 },
        time: BIKE_START,
        legs: [
          { kind: "straight", length: 4, ...(stopped ? { pause: 1.5 } : {}) },
          { kind: "straight", length: 4 },
        ],
        ...(stopped ? { speeds: [0, 0] } : { endSpeed: 0 }),
        cruise: 2,
        startSpeed: 0,
        acceleration: 2,
        deceleration: 2,
      });
      const result = AutoMovieMotionVehicle.drive({
        entity,
        trajectory,
        vehicle,
      });
      assert.ok(result.success, !result.success ? result.errors.map(({ reason }) => reason).join("; ") : undefined);
      assert.ok(result.value);
      const bike = result.value;
      const reader = AutoMovieEngineEntity.prepareReader(bike);
      const prop: IAutoMovieMotionHumanPropReader = {
        prop: {
          subject: reader.entity,
          frame: reader.root(bike.start),
          points: {},
        },
        frame: reader.root,
        prepareSite(site: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> {
          const read: ReturnType<typeof reader.site> = reader.site(site);
          return (film: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> => ({
            success: true, value: read(film),
          });
        },
      };
      return {
        bike,
        reader,
        rider: seatedRider(body, prop, bike.start, bike.end, entrySeat, 0),
      };
    };
    const direct: IPlan = build(false);
    const stopped: IPlan = build(true);
    assert.deepEqual([
        direct.reader.entity,
        stopped.reader.entity,
        direct.rider.subject,
        stopped.rider.subject,
      ], ["raceBike", "raceBike", SUBJECT, SUBJECT], "one bicycle and one performer in both cases");
    assert.ok(nclose(direct.bike.end, BIKE_START + 5, 1e-9) &&
        nclose(stopped.bike.end, BIKE_START + 7.5, 1e-9), "straight course ends in five seconds, stop-and-restart in seven and a half");

    // A four-metre leg from rest to rest has one second each of ramp up,
    // steady cruise and ramp down at the authored 2 m/s and 2 m/s².
    const stop: number = BIKE_START + 3;
    const atStop = stopped.bike.pose(stop);
    const resumed = stopped.bike.pose(stop + 1.5);
    assert.ok(vclose(atStop.root.position, { x: FIRST_RACK.x, y: 0, z: FIRST_RACK.z + 4 }) &&
        vclose(resumed.root.position, atStop.root.position) &&
        stopped.bike.pose(stop + 2).root.position.z > atStop.root.position.z, "the pause starts and ends at the middle course mark");
    for (const film of [stop + 1, stop + 1.5, stop + 0.5, stop + 1]) {
      const now = stopped.bike.pose(film);
      assert.ok(vclose(now.root.position, atStop.root.position) &&
          qclose(now.root.rotation, atStop.root.rotation) &&
          (["frontSpin", "rearSpin", "crank"] as const).every((link) =>
            nclose(now.travels[link]!, atStop.travels[link]!, 1e-8),
          ), "the bike holds its frame and articulation through the wait");
      for (const site of [
        "leftGrip",
        "rightGrip",
        "leftPedal",
        "rightPedal",
      ] as const) {
        const read = stopped.reader.site(site);
        assert.ok(vclose(read(film).position, read(stop).position) &&
            qclose(read(film).rotation, read(stop).rotation), `${site} keeps its world frame during the pause`);
      }
    }

    for (const [{ bike, reader, rider }, distanceAtMidRead] of [
      [direct, 6],
      [stopped, 4],
    ] as const) {
      const end = bike.pose(bike.end);
      const radius: number = bicycle.dimensions.wheelDiameter! / 2;
      const turns: number = BIKE_LENGTH / (2 * Math.PI * radius);
      const whole: number = Math.floor(turns);
      const phase: number = turns - whole;
      const dock: IAutoMovieVector3 = {
        x: FIRST_RACK.x,
        y: 0,
        z: FIRST_RACK.z + BIKE_LENGTH,
      };
      assert.ok(vclose(end.root.position, dock), "the same upright bike finishes eight metres down the lane");
      for (const link of ["frontSpin", "rearSpin"] as const) {
        const cycle = reader.cycle(`spin:${link}`)!;
        assert.ok(cycle.count(bike.end) === whole &&
            nclose(cycle.phase(bike.end), phase) &&
            nclose(end.travels[link]!, 360 * phase), `${link} has the expected whole turns and wrapped travel`);
      }
      const saddle = reader.site("saddle");
      const rackOrigin: IAutoMovieVector3 = {
        x: dock.x,
        y: dock.y,
        z: dock.z + saddleNose.z,
      };
      const bar = AutoMovieEngineVector3.add(
        rackOrigin,
        rack.affordance("bar").frame.translation,
      );
      assert.ok(vclose(saddle(bike.end).position, bar) &&
          vclose(saddle(bike.end + 1).position, bar), "the finishing saddle nose meets the rack bar and holds its position");
      assert.deepEqual(rider.motion.contacts, [
          {
            part: "seat",
            kind: "seat",
            start: 0,
            end: 1,
            support: {
              kind: "prop",
              subject: "raceBike",
              point: "saddle",
              carries: false,
            },
          },
        ], "the mounted leg bears on the same named saddle");
      // Both courses travel one metre in the first second. At 3.5 s the
      // direct course has cruised for another 2.5 s and the other is parked.
      for (const [film, distance] of [
        [BIKE_START, 0],
        [bike.end, BIKE_LENGTH],
        [BIKE_START + 3.5, distanceAtMidRead],
        [BIKE_START + 1, 1],
        [bike.end, BIKE_LENGTH],
      ] as const) {
        assert.ok(vclose(rider.seatAt(film), {
            ...entrySeat,
            z: entrySeat.z + distance,
          }), `the rider's seat follows the saddle at film second ${film}`);
      }
    }
  }

  /** Keep the seat-local contact as the seat rises and turns. */
  function movingSeat(body: IAutoMovieMotionHumanBody): void {
    const start: number = 23;
    const yaw: (degrees: number) => IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    const root: IAutoMovieRigidTransform = {
      position: { x: -3, y: 0, z: 7 },
      rotation: yaw(0),
    };
    const prop: IAutoMovieMotionHumanPropReader = {
      prop: { subject: "movingSeat", frame: root, points: {} },
      frame: (): IAutoMovieRigidTransform => root,
      prepareSite(site: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> {
        if (site !== "saddle") throw new Error(`Unknown site ${site}`);
        return (film: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> => {
          const elapsed: number = film - start;
          return { success: true, value: {
            position: { x: -3, y: 1.2 + 0.125 * elapsed, z: 7 },
            rotation: yaw(90 + 45 * elapsed),
          } };
        };
      },
    };
    // At 90 degrees the rearward offset points along -X. At 135 degrees it
    // splits evenly between -X and +Z. At 180 degrees it points along +Z.
    const diagonal: number = 0.135 / Math.SQRT2;
    const first: IAutoMovieVector3 = { x: -3.135, y: 1.2, z: 7 };
    const middle: IAutoMovieVector3 = {
      x: -3 - diagonal,
      y: 1.325,
      z: 7 + diagonal,
    };
    const last: IAutoMovieVector3 = { x: -3, y: 1.45, z: 7.135 };
    const rider: IRider = seatedRider(body, prop, start, start + 2, first, 90);
    for (const [elapsed, expected] of [
      [0, first],
      [2, last],
      [1, middle],
      [0, first],
      [2, last],
      [1, middle],
    ] as const) {
      const actual: IAutoMovieVector3 = rider.seatAt(start + elapsed);
      const gap: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(actual, expected),
      );
      assert.ok(gap <= AutoMovieEngineFilmTolerance.SITE, `the rising and turning saddle carries the rider's seat at ${elapsed} s (gap ${gap} m)`);
    }
  }

  /**
   * Exercise the shallow-water and already-landed entry states of the athlete.
   *
   * Scenarios:
   *
   * 1. Two final crawl strokes keep the wetted athlete immersed, with no dry
   *    plants. A direct handoff to a land run refuses that base, even at the last
   *    stroke's end.
   * 2. From an independently landed entry, the run waits at rest and settles
   *    with both feet supporting it at the route endpoint. Seeking back to the
   *    start and forward to the finish repeats both positions.
   */
  function entryStates(body: IAutoMovieMotionHumanBody): void {
    const water: number = 0.45;
    const swimContext = motionActionContext<AutoMovieMotionHumanAquatic.ISurfaceInPlace>(
      body,
      { kind: "frontCrawl", cycles: 2, water },
      {
        subject: SUBJECT,
        offset: 3,
        posture: {
          root: { x: 1.5, y: water, z: -1 },
          yaw: 0,
          pitch: 0,
          roll: 0,
          limbs: {},
          joints: body.relaxed,
        },
        base: { kind: "immersed" },
        supports: [],
      },
    );
    const swim: NonNullable<ReturnType<typeof AutoMovieMotionHumanAquatic.surfaceInPlace>["value"]> = requireMotionValue(AutoMovieMotionHumanAquatic.surfaceInPlace(swimContext));
    assert.deepEqual({ base: swim.ends, contacts: swim.contacts }, { base: { kind: "immersed" }, contacts: [] }, "the final strokes keep immersion without dry plants");
    const swimEnd = AutoMovieMotionHumanEvaluator.prepareRead(body, swim)(
      outgoingSecond(swim.end),
      [],
      undefined,
      swimContext.entry.posture,
    );
    const fromWater = motionActionContext<AutoMovieMotionHumanLocomotion.ITravel>(
      body,
      {
        mode: "run",
        path: [{ x: 1.5, y: 0, z: 5 }],
        seconds: 8,
        hold: 0.2,
      },
      {
        subject: SUBJECT,
        offset: swimContext.offset + swim.end,
        posture: swimEnd,
        base: swim.ends!,
        supports: [],
      },
    );
    const refusal: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanLocomotion.travel(fromWater));
    assert.deepEqual([refusal?.kind, refusal?.axis], ["base", "base"], "a run needs the intervening support transfer");

    const from: IAutoMovieVector3 = { x: 2.8, y: 0, z: 11 };
    const to: IAutoMovieVector3 = { x: 2.8, y: 0, z: 15 };
    const wait: number = 0.25;
    const landed = motionActionContext<AutoMovieMotionHumanLocomotion.ITravel>(
      body,
      { mode: "run", path: [to], wait, seconds: 8, hold: 0.25 },
      { subject: SUBJECT, offset: 20, at: from },
    );
    const run: NonNullable<ReturnType<typeof AutoMovieMotionHumanLocomotion.travel>["value"]> = requireMotionValue(AutoMovieMotionHumanLocomotion.travel(landed));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, run);
    const readRun = (t: number): IAutoMovieMotionHumanPosture =>
      read(t, [], undefined, landed.entry.posture);
    const last: number = outgoingSecond(run.end);
    const start = readRun(0);
    const finish = readRun(last);
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    assert.ok(vclose(start.root, landed.entry.posture.root, tolerance) &&
        vclose(readRun(wait / 2).root, landed.entry.posture.root, tolerance), "an already landed athlete holds the entered hip origin through the wait");

    const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const shown = feet.map(display(finish));
    const left = shown[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    const right = shown[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
    assert.ok(nclose((left.x + right.x) / 2, to.x, tolerance) &&
        nclose((left.z + right.z) / 2, to.z, tolerance), "the displayed ankle midpoint reaches the authored route endpoint");

    // On this +Z course the closing stance centres the rest ankles on the
    // route point. The rig origin is behind that point by their rest offset.
    const restLeft = body.rest[AutoMovieEngineBoneIndex.leftFoot]!;
    const restRight = body.rest[AutoMovieEngineBoneIndex.rightFoot]!;
    const expectedX: number = to.x - (restLeft.x + restRight.x) / 2;
    const expectedZ: number = to.z - (restLeft.z + restRight.z) / 2;
    assert.ok(nclose(finish.root.x, expectedX, tolerance) &&
        nclose(finish.root.z, expectedZ, tolerance), `the final hip origin is (${expectedX}, ${expectedZ}) on the ground plane`);
    assert.ok(vclose(readRun(0).root, start.root, 1e-9) &&
        vclose(readRun(last).root, finish.root, 1e-9), "seeking backward and forward repeats the entry and final hip origins");
    assert.ok(run.events.some(({ name }) => /HeelStrike\d+$/.test(name)) &&
        (["leftFoot", "rightFoot"] as const).every((foot) =>
          run.contacts.some(
            (contact) =>
              contact.part === foot &&
              contact.support.kind === "ground" &&
              contact.start < 1 &&
              nclose(contact.end, 1, 1e-9),
          ),
        ), "the run records footfalls and both final ground support windows");
  }

  /** The mounted interval and its bicycle share the bike's film seconds. */
  interface IPlan {
    bike: IAutoMovieMotionEntityPlan;
    reader: IAutoMovieMotionEntityReader;
    rider: IRider;
  }

  /** A seated rider's plan and displayed contact in film seconds. */
  interface IRider {
    subject: string;
    motion: IAutoMovieMotionHumanPrepared;
    seatAt(film: number): IAutoMovieVector3;
  }

  /** Prepare the carried base of an already-seated athlete. */
  function seatedRider(
    body: IAutoMovieMotionHumanBody,
    prop: IAutoMovieMotionHumanPropReader,
    start: number,
    end: number,
    seat: IAutoMovieVector3,
    yaw: number,
  ): IRider {
    const socket: IAutoMovieMotionHumanBody["surfaces"]["sockets"]["seat"] =
      body.surfaces.sockets.seat;
    const index: number = AutoMovieEngineBoneIndex[socket.bone];
    const bones: ReturnType<typeof body.poseResolution.prepareBones> =
      body.poseResolution.prepareBones([socket.bone]);
    const place: ReturnType<
      typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
    > = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      socket,
    );
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    function seatOf(pose: IAutoMoviePose): IAutoMovieVector3 {
      return place(bones.map(pose)[index]!).point;
    }

    // Set the seated rig origin from the socket, which lies above the origin.
    const seated: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 0, z: 0 },
      yaw,
      pitch: 0,
      roll: 0,
      joints: {
        ...body.relaxed,
        leftUpperLeg: [75, 0, 0],
        rightUpperLeg: [75, 0, 0],
      },
      limbs: {},
    };
    const entered: IAutoMovieMotionHumanPosture = {
      ...seated,
      root: AutoMovieEngineVector3.subtract(seat, seatOf(display(seated))),
    };
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(
        body,
        {},
        {
          subject: SUBJECT,
          offset: start,
          posture: entered,
          base: { kind: "seated" },
          supports: [],
        },
      ),
      prop: (id: string): IAutoMovieMotionHumanPropReader => {
        if (id !== prop.prop.subject) throw new Error(`Unknown prop ${id}`);
        return prop;
      },
    };
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [{ name: "ride", length: end - start, fixed: true, event: false }],
      },
    ));
    const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.ride(
      context,
      {
        phases,
        site: { type: "site", entity: prop.prop.subject, site: "saddle" },
        share: 0,
        posture: "seat",
      },
    ));
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [] }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const last: number = outgoingSecond(motion.end);
    return {
      subject: context.subject,
      motion,
      seatAt(film: number): IAutoMovieVector3 {
        const time: number = Math.min(film - start, last);
        return seatOf(display(read(time, [], undefined, entered)));
      },
    };
  }

  /** Read the outgoing pose inside the evaluator's half-open action window. */
  function outgoingSecond(end: number): number {
    return end - Number.EPSILON * end;
  }

  test("Verify the bicycle leg and the athletic entry states of a triathlon", () => {
    const body: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
    bicycleLeg(body);
    movingSeat(body);
    entryStates(body);
  });
});

describe("locomotion body profile plan", () => {
  /** Comfortable step length (metres) and cadence (steps per minute). */
  interface ICohort {
    profile: IAutoMovieMotionHumanVariationProfile;
    step: number;
    cadence: number;
  }

  const COHORTS: readonly ICohort[] = [
    // Rygelová et al. (2023), doi:10.1371/journal.pone.0285558, age 2.
    { profile: { kind: "toddler", age: 2 }, step: 0.34, cadence: 60 / 0.38 },
    // Lythgo et al. (2011), doi:10.1016/j.gaitpost.2010.09.017, age 8.
    { profile: { kind: "child", age: 8 }, step: 0.631, cadence: 130.8 },
    // Gait Parameters in Healthy Older Adults in Korea, PMC11824536, Table 2.
    { profile: { kind: "elderly", age: 75 }, step: 0.5169, cadence: 104.47 },
    // Kinetic Gait Parameters in Unilateral Lower Limb Amputations, Table 2.
    { profile: { kind: "prosthetic", side: "left" }, step: 0.6669, cadence: 103.7823 },
    // Kinematic Analysis of Gait in Pregnancy, PMC3572696, Table 1.
    { profile: { kind: "pregnant", week: 25 }, step: 0.63, cadence: 120 / 1.081 },
    // Pataky et al. (2014), doi:10.1002/oby.20514, BMI [35, 40).
    { profile: { kind: "obese", bmi: 35 }, step: 0.63, cadence: 109 },
  ];

  /**
   * Expose the measured body profiles on the authored travel clock.
   *
   * Scenarios:
   *
   * 1. Each profile selects its cohort's step length and cadence while the
   *    wait, deadline and final hold keep their authored seconds.
   * 2. The same seed replays the local foot cues at another film offset. The
   *    entry waits, the root travels, and repeated reads agree after an
   *    interleaved later read.
   * 3. The toddler's lower age boundary is admitted. A smaller age and a
   *    profiled run refuse on their respective axes.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the cohort measurements, walk clock, replay and refusal cases.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public travel template and evaluator on an in-memory standing entry.
   * @evidence contracts/development/testing.md#independent-expectations The cohort studies and authored phase lengths supply the expectations.
   */
  test("Expose the measured body profiles on the authored travel clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const request: AutoMovieMotionHumanLocomotion.ITravel = {
      mode: "walk",
      path: [{ x: 0, y: 0, z: 3 }],
      wait: 0.5,
      seconds: 8,
      hold: 0.25,
    };
    for (const { profile, step, cadence } of COHORTS) {
      const label: string = profile.kind;
      const params: AutoMovieMotionHumanLocomotion.ITravel = {
        ...request,
        profile,
      };
      const context = motionActionContext(body, params, {
        offset: 3,
        tempo: 1.3,
      });
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanLocomotion.travel(context));
      const replay: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanLocomotion.travel(
          motionActionContext(body, params, {
            offset: 5,
            tempo: 1.3,
          }),
        ));
      const second = (name: string): number =>
        plan.events.find((event) => event.name === name)?.time ?? -1;
      const arrive: number = second("arrive");
      assert.ok(nclose(second("move"), 0.5) &&
          nclose(second("hold"), 8.5) &&
          nclose(plan.end, 8.75) &&
          arrive > 0.5 &&
          arrive <= 8.5, `${label} keeps the fixed authored clock through settlement`);
      assert.ok(plan.variations.some(({ key, value, source }) =>
          key === "variation.profile.step" && source.type === "cited" && nclose(value, step),
        ) &&
          plan.variations.some(({ key, value, source }) =>
            key === "variation.profile.cadence" && source.type === "cited" && nclose(value, cadence),
          ), `${label} publishes the two cohort measurements`);
      assert.ok(plan.events.some(({ name }) => /HeelStrike\d+$/.test(name)) &&
          plan.events.length === replay.events.length &&
          plan.events.every(({ name, time }, index) =>
            name === replay.events[index]!.name && nclose(time, replay.events[index]!.time),
          ), `${label} replays its foot cues at another film offset`);
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
      const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
      const middle: number = (0.5 + arrive) / 2;
      const moving: IAutoMovieMotionHumanPosture = read(
        middle,
        [],
        undefined,
        entry,
      );
      assert.ok(vclose(read(0.25, [], undefined, entry).root, entry.root) &&
          moving.root.z > entry.root.z &&
          read(8.6, [], undefined, entry).root.z > moving.root.z &&
          (["leftFoot", "rightFoot"] as const).every((foot) =>
            plan.contacts.some(({ kind, part, start, end }) =>
              kind === "plant" && part === foot && start * plan.end <= 8.6 && end * plan.end > 8.6,
            ),
          ), `${label} waits, travels forward, and settles with both feet planted`);
      assert.ok(vclose(read(middle, [], undefined, entry).root, moving.root), `${label} pose replays after an interleaved read`);
    }

    for (const [mode, age, axis] of [
      ["walk", 1.99, "age"],
      ["run", 2, "profile"],
    ] as const) {
      const refusal: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanLocomotion.travel(
        motionActionContext(body, {
          ...request,
          mode,
          profile: { kind: "toddler", age },
        }),
      ));
      assert.deepStrictEqual([refusal?.kind, refusal?.axis], ["parameter", axis], `${axis} refusal`);
    }
  });
});
