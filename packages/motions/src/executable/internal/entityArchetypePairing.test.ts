import {
  AutoMovieArchetypeAircraft,
  AutoMovieArchetypeBird,
  AutoMovieArchetypeDoubleScull,
  AutoMovieArchetypeFish,
  AutoMovieArchetypeFlower,
  AutoMovieArchetypeGrass,
  AutoMovieArchetypeHelicopter,
  AutoMovieArchetypeInsect,
  AutoMovieArchetypeShrub,
  AutoMovieArchetypeSnake,
} from "@automovie/archetypes";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionTrajectoryPlanner,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionAircraft } from "../../entity/AutoMovieMotionAircraft";
import { AutoMovieMotionBird } from "../../entity/AutoMovieMotionBird";
import { AutoMovieMotionFish } from "../../entity/AutoMovieMotionFish";
import { AutoMovieMotionFlock } from "../../entity/AutoMovieMotionFlock";
import { AutoMovieMotionProp } from "../../entity/AutoMovieMotionProp";
import { AutoMovieMotionRotorcraft } from "../../entity/AutoMovieMotionRotorcraft";
import { AutoMovieMotionSnake } from "../../entity/AutoMovieMotionSnake";
import { AutoMovieMotionVehicle } from "../../entity/AutoMovieMotionVehicle";
import { requireArchetypeFixture } from "../../internal/test/requireArchetypeFixture";

/**
 * @evidence contracts/development/testing.md#behavioral-verification Uses the stock vehicle binding to read the seats, fixed footplates and actual blade corners.
 * @evidence contracts/development/testing.md#independent-expectations The rail has 0.48 m travel, and the measured 0.44 by 0.22 m blade reaches the level water through the drive and the authored clearance on recovery.
 */
test("the double scull moves both seats on its stroke while the footplates remain fixed", (): void => {
  const model = requireArchetypeFixture(AutoMovieArchetypeDoubleScull.create());
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(model);
  const clearance: number = 0.1;
  const vehicle = requireArchetypeFixture(AutoMovieArchetypeDoubleScull.vehicle(model, {
    stroke: 2, driveEnd: 0.7, recoveryStart: 0.25, bladeClearance: clearance,
  }));
  const course = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 4 }],
    cruise: 1,
    startSpeed: 1,
    endSpeed: 1,
  });
  if (!course.success) assert.fail(course.errors[0]!.reason);
  const result = AutoMovieMotionVehicle.drive({ entity, vehicle, trajectory: course.value });
  if (!result.success) assert.fail(result.errors[0]!.reason);
  const plan = result.value;
  // At 30 strokes per minute Kleshnev's 0.84 r + 25.1 percent is 50.3% of 2 s.
  const extraction: number = 1.006;
  const recovery: number = 2 - extraction;
  assert.ok(plan.instants.some(({ name, time }) => name === "extract0" && Math.abs(time - extraction) < 1e-12));
  assert.ok(plan.instants.some(({ name, time }) => name === "catch1" && Math.abs(time - 2) < 1e-12));
  const prepared = AutoMovieEngineEntity.prepare(entity);
  const origin = prepared.pose(plan.pose(0));
  for (const [time, extension] of [[0.35 * extraction, 0.24], [0.7 * extraction, 0.48], [extraction + 0.25 * recovery, 0.48], [extraction + 0.625 * recovery, 0.24], [2, 0]] as const) {
    const sample = plan.pose(time);
    const posed = prepared.pose(sample);
    for (const station of ["bow", "stroke"] as const) {
      const slide = `${station}Slide` as const;
      assert.ok(Math.abs(posed.links[slide]!.position.z - origin.links[slide]!.position.z - time - extension) <= 1e-9);
      const foot = `${station}LeftFoot` as const;
      assert.ok(Math.abs(posed.sites[foot]!.position.z - origin.sites[foot]!.position.z - time) <= 1e-9);
    }
  }
  for (const side of ["Left", "Right"] as const) {
    const site = `bow${side}BladeTip` as const;
    const blade = (time: number) => prepared.pose(plan.pose(time)).sites[site]!;
    const halfHeight = (tip: ReturnType<typeof blade>): number => 0.11 * Math.abs(
      AutoMovieEngineQuaternion.rotateVector(tip.rotation, { x: 0, y: 0, z: 1 }).y,
    );
    const atCatch = blade(0);
    assert.ok(Math.abs(atCatch.position.y - halfHeight(atCatch)) <= 1e-9);
    const working = blade(extraction / 2);
    const loom = AutoMovieEngineQuaternion.rotateVector(working.rotation, { x: 0, y: 1, z: 0 });
    assert.ok(Math.abs(working.position.y - 0.44 * loom.y + halfHeight(working)) <= 1e-9);
    const recovered = blade(extraction + recovery / 2);
    assert.ok(Math.abs(recovered.position.y - halfHeight(recovered) - clearance) <= 1e-9);
  }
});

/**
 * Pin that the bird flight law drives the stock bird archetype's own hinges.
 *
 * The entity is the archetype's model as the engine lowers it, with no rig of
 * the test's own. A bounding flap binds both shoulders and both wrist folds:
 * the law admits the rig, the shoulders swing the authored stroke, the posed
 * wrists fall at the stroke's bottom, and the hands tuck in the bound's pause.
 */
test("the bird flight law flaps and bounds the stock bird archetype on its own hinges", (): void => {
  const bird = requireArchetypeFixture(AutoMovieArchetypeBird.create());
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(bird);
  // Pennycuick (1990): a 0.647 m pigeon wing pair spans 0.064 m^2; the area
  // scales with the drawn span squared at the same shape.
  const span: number = bird.dimensions.span ?? Number.NaN;
  const result: AutoMovieMotionBird.IFlightResult<string> = AutoMovieMotionBird.flight({
    entity,
    wings: {
      mode: "flapBound",
      mass: bird.dimensions.mass ?? Number.NaN,
      span,
      area: 0.064 * (span / 0.647) ** 2,
      frequency: 2,
      amplitude: 80,
      duty: 0.5,
      shoulders: { left: "leftShoulder", right: "rightShoulder" },
      folds: {
        left: { link: "leftWrist", folded: 60 },
        right: { link: "rightWrist", folded: 60 },
      },
    },
    course: {
      start: { time: 10, position: { x: 0, y: 3, z: 0 }, heading: 0, climb: 0, speed: 4 },
      legs: [{ type: "climb", length: 5.5, angle: 0, speed: 4 }],
      acceleration: 2,
      deceleration: 2,
    },
  });
  if (!result.success) assert.fail(result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const plan: IAutoMovieMotionEntityPlan<string> = result.value;

  // A 2 Hz stroke from 10 s bottoms a quarter second later, each shoulder
  // half the 80 degree amplitude down.
  const bottom: IAutoMovieMotionPose<string> = plan.pose(10.25);
  for (const side of ["left", "right"] as const)
    assert.ok(
      Math.abs((bottom.travels[`${side}Shoulder`] ?? 0) + 40) <= 1e-9,
      `${side} shoulder at the bottom: ${bottom.travels[`${side}Shoulder`]}`,
    );
  const prepared = AutoMovieEngineEntity.prepare(entity);
  const root = bottom.root;
  const rest = prepared.pose({ root, links: {}, travels: {} }).links;
  const low = prepared.pose(bottom).links;
  for (const side of ["left", "right"] as const)
    assert.ok(
      low[`${side}Wrist`]!.position.y < rest[`${side}Wrist`]!.position.y - 0.03,
      `${side} wrist falls at the bottom`,
    );
  // In the bound's pause the hands are tucked on their folds.
  const pause: IAutoMovieMotionPose<string> = plan.pose(10.75);
  for (const side of ["left", "right"] as const)
    assert.ok(
      Math.abs((pause.travels[`${side}Wrist`] ?? 0) - 60) <= 1e-9,
      `${side} wrist tucked in the pause: ${pause.travels[`${side}Wrist`]}`,
    );
});

/**
 * The ground walk reads the stock pigeon's heel-strike clock and toe sole.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Plans the same stock bird walk at the origin and on a translated course, then reads its displayed soles during stance.
 * @evidence contracts/development/testing.md#independent-expectations A horizontal translation leaves lift before landing and preserves the ground height and stance slip at each sole.
 */
test.each([0, -0.12])("the stock pigeon plants each foot with course origin z=%s", (z: number): void => {
  const entity: IAutoMovieEntity = AutoMovieArchetypeBird.entity(
    requireArchetypeFixture(AutoMovieArchetypeBird.create()),
  );
  const prepared: IAutoMovieEntity.IPrepared<string> = AutoMovieEngineEntity.prepare(entity);
  const rest = prepared.pose({
    root: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    links: {},
    travels: {},
  });
  const knee: number = rest.links.leftKnee!.position.y;
  const speed: number = 0.15;
  const course = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z, heading: 0 },
    legs: [{ kind: "straight", length: 0.24 }],
    cruise: speed,
    startSpeed: speed,
    endSpeed: speed,
  });
  if (!course.success) assert.fail(course.errors[0]!.reason);
  const walk = AutoMovieMotionBird.walk({
    entity,
    trajectory: course.value,
    body: { withers: knee, hip: knee },
    reference: knee,
    gait: {
      rows: [{ speed, stride: 0.4, deviation: 0, stance: 0.25 }],
      bob: 0,
      nod: { range: 0, timing: "bob" },
      fold: { legs: 0 },
      lift: { legs: 0.1 },
    },
  });
  if (!walk.success)
    assert.fail(
      walk.errors.map(({ axis, reason }) => `${axis}: ${reason}`).join("\n"),
    );
  const { plan, footfalls } = walk.value;
  for (const side of ["left", "right"] as const) {
    const foot = `${side}Foot` as const;
    const link = entity.effectors.find(({ id }) => id === foot);
    assert.deepEqual(link?.chain, [`${side}Knee`, `${side}Hock`, foot]);
    const stance = footfalls.stances.find(
      ({ effector, start, end }) =>
        effector === foot && start >= plan.start && end <= plan.end,
    );
    assert.ok(stance);
    const read = (t: number): IAutoMovieVector3 =>
      prepared.pose(plan.pose(t)).effectors[foot]!.position;
    const span: number = stance.end - stance.start;
    const first: IAutoMovieVector3 = read(stance.start + 0.25 * span);
    const last: IAutoMovieVector3 = read(stance.start + 0.75 * span);
    assert.ok(Math.abs(first.y) <= AutoMovieEngineFilmTolerance.RIGID);
    assert.ok(AutoMovieEngineVector3.distance(first, last) <= AutoMovieEngineFilmTolerance.SLIP);
  }
});

/**
 * Pin that the serpentine pose plays the stock snake archetype on its own
 * hinges.
 *
 * The entity is the archetype's model as the engine lowers it, and the links
 * are its chain, head to tail: the head's link to the first hinge, each hinge
 * to the next, the last to the tail tip. The serpenoid keeps every length, so
 * each hinge of the placed, posed snake stands where the law lays the leading
 * point of the link behind it, with the head held at the snout.
 */
test("the serpentine pose plays its wave on the stock snake archetype's own hinges", (): void => {
  const snake = requireArchetypeFixture(AutoMovieArchetypeSnake.create());
  const length: number = snake.dimensions.length ?? Number.NaN;
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(snake);
  const links: number[] = chainLinks(entity, AutoMovieArchetypeSnake.SEGMENTS, length);
  const hinges: string[] = chainHinges(AutoMovieArchetypeSnake.SEGMENTS);
  const wave: AutoMovieMotionSnake.ISerpentine = {
    links,
    wavelength: length / 1.5,
    frequency: 1,
    winding: 40,
  };
  const placement = PLACEMENT;
  const posed = AutoMovieMotionSnake.serpentinePose({ ...wave, entity, hinges, placement, start: 1, end: 4 });
  if (!posed.success) assert.fail(posed.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const laid = AutoMovieMotionSnake.serpentine(wave);
  if (!laid.success) assert.fail(laid.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const shown = AutoMovieEngineEntity.prepare(entity);
  const rest = chainRest(entity);
  const head = rest.segment1!.position;
  const place = AutoMovieEngineRigidTransform.preparePoint(placement);
  for (const t of [1.3, 2.2, 3.9]) {
    const posedLinks = shown.pose(posed.value.pose(t)).links;
    const frames = laid.value.at(t);
    hinges.forEach((hinge: string, k: number): void => {
      // The hinges turn about +Y, so each keeps its own height at rest.
      const lead = frames[k + 1]!.position;
      const expected = place({ x: head.x + lead.x, y: rest[hinge]!.position.y, z: lead.z });
      const at = posedLinks[hinge]!.position;
      const miss: number = Math.hypot(at.x - expected.x, at.y - expected.y, at.z - expected.z);
      assert.ok(miss <= 1e-9, `${hinge} at ${t} s misses the wave by ${miss} m`);
    });
  }
});

/**
 * Pin that the body-and-tail pose plays the stock fish archetype on its own
 * hinges.
 *
 * The links are the lowered rig's chain, the last running to the caudal fin's
 * tip. A subcarangiform envelope, zero at the head and growing toward the
 * tail, turns every link of the placed, posed fish along the law's own link
 * behind each hinge, within the archetype's bend.
 */
test("the body-and-tail pose plays its wave on the stock fish archetype's own hinges", (): void => {
  const fish = requireArchetypeFixture(AutoMovieArchetypeFish.create());
  const length: number = fish.dimensions.length ?? Number.NaN;
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(fish);
  const links: number[] = chainLinks(entity, AutoMovieArchetypeFish.SEGMENTS, length);
  const hinges: string[] = chainHinges(AutoMovieArchetypeFish.SEGMENTS);
  const wave: AutoMovieMotionFish.IBodyTail = {
    links,
    wavelength: length,
    frequency: 3,
    amplitude: (distance: number): number => 0.1 * length * (distance / length) ** 2,
  };
  const placement = PLACEMENT;
  const posed = AutoMovieMotionFish.bodyTailPose({ ...wave, entity, hinges, placement, start: 1, end: 4 });
  if (!posed.success) assert.fail(posed.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const laid = AutoMovieMotionFish.bodyTail(wave);
  if (!laid.success) assert.fail(laid.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const shown = AutoMovieEngineEntity.prepare(entity);
  for (const t of [1.1, 2.45, 3.7]) {
    const pose = posed.value.pose(t);
    const posedLinks = shown.pose(pose).links;
    const frames = laid.value.at(t);
    hinges.forEach((hinge: string, k: number): void => {
      const back = AutoMovieEngineQuaternion.rotateVector(posedLinks[hinge]!.rotation, { x: 1, y: 0, z: 0 });
      const expected = AutoMovieEngineQuaternion.rotateVector(
        placement.rotation,
        AutoMovieEngineQuaternion.rotateVector(frames[k + 1]!.rotation, { x: 0, y: 0, z: -1 }),
      );
      const miss: number = Math.hypot(back.x - expected.x, back.y - expected.y, back.z - expected.z);
      assert.ok(miss <= 1e-9, `${hinge} at ${t} s turns off the wave by ${miss}`);
      assert.ok(Math.abs(pose.travels[hinge]!) <= 45, `${hinge} at ${t} s: ${pose.travels[hinge]}`);
    });
  }
  const refused = AutoMovieMotionFish.bodyTailPose({
    ...wave,
    entity,
    hinges: [],
    placement,
    start: 1,
    end: 1,
  });
  assert.equal(refused.success, false);
  assert.deepEqual(refused.errors.map(({ cause }) => cause), ["clock", "links"]);
  for (const time of [0, 1, 2])
    assert.deepEqual(refused.value.pose(time), { root: placement, links: {}, travels: {} });
});

/**
 * Pin that the fixed-wing flight law flies the stock aircraft archetype.
 *
 * The archetype's origin is on the ground under its main wheels, so a
 * takeoff from a runway at `Y = 0` rolls with the wheels on it until
 * rotation. With no propeller bound the law moves the root only; the
 * propeller's crank stays at rest.
 * The ground run follows the POH's distance: a 172S at maximum weight lifts
 * off 960 ft from brake release, about 1.3 m/s^2 to a 55 KIAS rotation.
 */
test("the fixed-wing flight law rolls and lifts the stock aircraft archetype off the runway", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(
    requireArchetypeFixture(AutoMovieArchetypeAircraft.create()),
  );
  const result = AutoMovieMotionAircraft.flight({
    entity,
    course: {
      start: {
        position: { x: 0, y: 0, z: 0 },
        heading: 0,
        climb: 0,
        speed: 0,
        time: 4,
      },
      acceleration: 1.4,
      deceleration: 1.4,
      legs: [
        {
          type: "takeoff",
          rotate: 28,
          pitch: 8,
          duration: 2,
          climb: 10,
          speed: 32,
          height: 15,
        },
      ],
    },
  });
  if (!result.success) assert.fail(result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const plan: IAutoMovieMotionEntityPlan<string> = result.value;
  assert.deepEqual(
    plan.instants.map(({ name }) => name),
    ["leg1Start", "rotate", "liftoff"],
  );
  // 28 m/s from rest at 1.4 m/s^2 is a 20 s roll on the runway.
  const rotate: number = plan.instants[1]!.time;
  assert.ok(Math.abs(rotate - 24) <= 1e-9, `${rotate}`);
  const rolling: IAutoMovieMotionPose<string> = plan.pose(rotate - 1);
  assert.ok(Math.abs(rolling.root.position.y) <= 1e-9, `${rolling.root.position.y}`);
  assert.ok(plan.pose(plan.end).root.position.y > 10);
  assert.deepEqual(plan.pose(plan.end).travels, {});
});

/**
 * Pin that the autorotation law turns the stock helicopter archetype's rotor.
 *
 * The archetype's origin is on the ground under its mast and its main rotor
 * is a continuous crank about the body's `+Y`, the link the law binds. The
 * descent's keys run from a 5 m entry to touchdown on the ground at `Y = 0`,
 * where the skids rest; the rotor accumulates signed travel throughout.
 */
test("the autorotation law lands the stock helicopter archetype on its skids, turning its main rotor", (): void => {
  const helicopter = requireArchetypeFixture(AutoMovieArchetypeHelicopter.create());
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(helicopter);
  const result = AutoMovieMotionRotorcraft.autorotate({
    entity,
    rotor: "mainRotor",
    descent: {
      position: { x: 0, y: 5, z: 2 },
      velocity: { x: 2, y: -1, z: 0 },
      time: 12,
      ground: 0,
      heading: 90,
      pitch: 0,
      speed: 3,
      spin: "clockwise",
      flare: 2,
      sink: 1,
      keys: [
        {
          time: 14,
          position: { x: 4, y: 2, z: 2 },
          velocity: { x: 2, y: -2, z: 0 },
          pitch: -20,
          speed: 5,
        },
        {
          time: 15,
          position: { x: 5.5, y: 0.5, z: 2 },
          velocity: { x: 1, y: -1, z: 0 },
          pitch: -8,
          speed: 7,
        },
        {
          time: 16,
          position: { x: 6, y: 0, z: 2 },
          velocity: { x: 0, y: -0.25, z: 0 },
          pitch: 0,
          speed: 1,
        },
      ],
    },
  });
  if (!result.success) assert.fail(result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const plan = result.value;
  assert(plan !== null);
  const touchdown: IAutoMovieMotionPose<string> = plan.pose(16);
  assert.ok(Math.abs(touchdown.root.position.y) <= 1e-10, `${touchdown.root.position.y}`);
  // Clockwise seen from above: the travel about +Y runs negative.
  assert.ok((touchdown.travels.mainRotor ?? 0) < -360, `${touchdown.travels.mainRotor}`);
  // The posed hub stays on the mast, at the drawn hub's height over the skids.
  const hub = AutoMovieEngineEntity.prepare(entity).pose(touchdown).links.mainRotor!;
  const drawn = helicopter.affordance("mainRotor").frame.translation;
  assert.ok(
    Math.abs(hub.position.y - drawn.y) <= 1e-9 &&
      Math.abs(hub.position.x - touchdown.root.position.x) <= 1e-9,
    JSON.stringify(hub.position),
  );
});

/**
 * Pin that the swarm carries stock insect archetypes on its member frames.
 *
 * The swarm plans one world frame per insect, with no rig of its own. Each
 * honey bee is its archetype's lowered entity, posed with that frame as its
 * root, and each wing hinge rides its body rigidly, as far from the root as
 * drawn.
 */
test("the swarm carries stock honey bee archetypes on its member frames", (): void => {
  const insect = requireArchetypeFixture(AutoMovieArchetypeInsect.create());
  const prepared = AutoMovieEngineEntity.prepare(AutoMovieEngineEntity.fromModel(insect));
  const length: number = insect.dimensions.length ?? Number.NaN;
  const result = AutoMovieMotionFlock.swarm({
    agents: [
      { at: { x: 0, y: 1.5, z: 0 }, velocity: { x: 0.5, y: 0, z: 0.5 } },
      { at: { x: 0.1, y: 1.55, z: 0.05 }, velocity: { x: -0.5, y: 0.1, z: 0 } },
      { at: { x: -0.05, y: 1.45, z: 0.1 }, velocity: { x: 0, y: -0.1, z: -0.5 } },
    ],
    repulsion: 4 * length,
    attraction: 0.5,
    speed: 1,
    turn: 360,
    vision: 360,
    noise: 10,
    seed: "honey-bee-swarm",
    start: 2,
    end: 4,
  });
  if (!result.success) assert.fail(result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const reach: Record<string, number> = Object.fromEntries(
    (["leftWing", "rightWing"] as const).map((id): [string, number] => {
      const at = insect.affordance(id).frame.translation;
      return [id, Math.hypot(at.x, at.y, at.z)];
    }),
  );
  assert.equal(result.value.agents.length, 3);
  for (const plan of result.value.agents)
    for (const t of [2, 3, 4]) {
      const root = plan.at(t).transform;
      const links = prepared.pose({ root, links: {}, travels: {} }).links;
      for (const [id, distance] of Object.entries(reach)) {
        const at = links[id]!.position;
        const offset: number = Math.hypot(
          at.x - root.position.x,
          at.y - root.position.y,
          at.z - root.position.z,
        );
        assert.ok(Math.abs(offset - distance) <= 1e-9, `${id} at ${t} s: ${offset}`);
      }
    }
});

/**
 * Pin that the vegetation pose drives the stock flower's stem on its own hinge.
 *
 * The entity is the archetype's model as the engine lowers it, with no rig of
 * the test's own. The branch is the daisy's stem as its hinge draws it: the
 * length to the bloom and the radius as drawn, along the hinge's +X. A wind
 * along the plant's +Z turns the hinge by the beam law's own tip slope for that
 * stem at its drawn base and direction: the stem's base holds and its tip
 * leans downwind about the hinge's +Y. The material is the law's own test
 * branch's, since no source read gives a daisy stem's.
 */
test("the vegetation pose bends the stock flower's stem on its own hinge", (): void => {
  const flower = requireArchetypeFixture(AutoMovieArchetypeFlower.create());
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(flower);
  const stem = flower.affordance("stem").frame;
  const along = AutoMovieEngineQuaternion.rotateVector(stem.rotation, { x: 1, y: 0, z: 0 });
  const across = AutoMovieEngineVector3.cross(
    AutoMovieEngineQuaternion.rotateVector(stem.rotation, { x: 0, y: 1, z: 0 }),
    along,
  );
  const bloom: number = flower.dimensions.bloom ?? Number.NaN;
  const height: number = flower.dimensions.height ?? Number.NaN;
  const drawn = flower.parts.find(({ id }) => id === "stem")!.geometry;
  const radius: number =
    drawn.type === "primitive" && drawn.shape.type === "cylinder" ? drawn.shape.radius : Number.NaN;
  const branch = {
    length: height - (bloom / 2) * Math.SQRT1_2,
    radius,
    tip: radius,
    stiffness: 1e7,
    density: 600,
    leaves: 0,
    damping: 0.2,
  };
  const wind = { mean: { x: 0, y: 0, z: 3 } };
  const posed = AutoMovieMotionProp.vegetationPose({
    entity,
    link: "stem",
    branch,
    placement: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    wind,
    start: 2,
    end: 6,
  });
  if (!posed.success) assert.fail(posed.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  const beam = AutoMovieMotionProp.vegetation({
    branch: { ...branch, base: stem.translation, direction: along },
    wind,
  });
  if (!beam.success) assert.fail(beam.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  assert(posed.value !== null && beam.value !== null);
  const shown = AutoMovieEngineEntity.prepare(entity);
  for (const t of [2, 4, 6]) {
    const pose = posed.value.pose(t);
    const travel: number = pose.travels.stem ?? Number.NaN;
    assert.ok(Math.abs(travel - beam.value(t).angle(1)) <= 1e-9, `travel at ${t} s: ${travel}`);
    assert.ok(travel > 0, `travel at ${t} s: ${travel}`);
    const turn: number = (travel * Math.PI) / 180;
    const frame = shown.pose(pose).links.stem!;
    const tip = AutoMovieEngineRigidTransform.preparePoint(frame)({ x: branch.length, y: 0, z: 0 });
    for (const axis of ["x", "y", "z"] as const) {
      assert.ok(Math.abs(frame.position[axis] - stem.translation[axis]) <= 1e-9, `base ${axis} at ${t} s`);
      const expected: number =
        stem.translation[axis] + branch.length * (Math.cos(turn) * along[axis] + Math.sin(turn) * across[axis]);
      assert.ok(Math.abs(tip[axis] - expected) <= 1e-9, `tip ${axis} at ${t} s: ${tip[axis]} vs ${expected}`);
    }
    assert.ok(across.z > 0 && tip.z > stem.translation.z + branch.length * along.z, `downwind at ${t} s`);
  }
});

test("stock grass culms and shrub stems bend independently on their material hinges", (): void => {
  const fixtures = [
    {
      model: requireArchetypeFixture(AutoMovieArchetypeGrass.create()),
      prefix: "culm",
      segments: ["culm", "raceme"],
      count: 5,
    },
    {
      model: requireArchetypeFixture(AutoMovieArchetypeShrub.create()),
      prefix: "stem",
      segments: ["stem"],
      count: 3,
    },
  ] as const;
  for (const { model, prefix, segments, count } of fixtures) {
    const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(model);
    const shown = AutoMovieEngineEntity.prepare(entity);
    const initial = shown.pose({ root: PLACEMENT, links: {}, travels: {} }).links;
    function branch(index: number): AutoMovieMotionProp.IVegetationHinge<string> {
      const cylinders = segments.map((part) => {
        const geometry = model.parts.find(({ id }) => id === `${part}-${index}`)?.geometry;
        assert.ok(geometry?.type === "primitive" && geometry.shape.type === "cylinder");
        return geometry.shape;
      });
      return {
        link: `${prefix}${index}`,
        branch: {
          length: cylinders.reduce((length, cylinder) => length + cylinder.height, 0),
          radius: cylinders[0]!.radius,
          tip: cylinders.at(-1)!.radius,
          stiffness: 1e9,
          density: 600,
          leaves: 0,
          damping: 0.2,
        },
      };
    }
    const bindings: Parameters<typeof AutoMovieMotionProp.vegetationSiblingPose>[0]["branches"] = [
      branch(0), branch(1), ...Array.from({ length: count - 2 }, (_, i) => branch(i + 2)),
    ];
    const wind = {
      mean: AutoMovieEngineQuaternion.rotateVector(PLACEMENT.rotation, { x: 0, y: 0, z: 0.75 }),
    };
    const result = AutoMovieMotionProp.vegetationSiblingPose({
      entity, branches: bindings, placement: PLACEMENT, wind, start: 2, end: 6,
    });
    if (!result.success)
      assert.fail(`${model.id}: ${result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n")}`);
    assert(result.value !== null);
    const { pose } = result.value;
    for (const time of [2, 4, 6]) {
      const frame = pose(time);
      const displayed = shown.pose(frame).links;
      assert.equal(Object.keys(frame.travels).length, count);
      for (const binding of bindings) {
        const { link, branch } = binding;
        const rest = initial[link]!;
        const current = displayed[link]!;
        const direction = AutoMovieEngineQuaternion.rotateVector(rest.rotation, { x: 1, y: 0, z: 0 });
        const beam = AutoMovieMotionProp.vegetation({
          branch: { ...branch, base: rest.position, direction }, wind,
        });
        if (!beam.success)
          assert.fail(`${link}: ${beam.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n")}`);
        assert(beam.value !== null);
        assert.ok(AutoMovieEngineVector3.distance(current.position, rest.position) <= 1e-9);
        assert.ok(frame.travels[link]! > 0 && frame.travels[link]! < 90);
        const leaned = AutoMovieEngineQuaternion.rotateVector(current.rotation, { x: 1, y: 0, z: 0 });
        const bend = beam.value(time);
        const free = AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.prepareAxisAngle(bend.axis)(bend.angle(1)),
          direction,
        );
        const axis = AutoMovieEngineQuaternion.rotateVector(rest.rotation, { x: 0, y: 1, z: 0 });
        const projected = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.addScaled(
          free, axis, -AutoMovieEngineVector3.dot(free, axis),
        ));
        assert.ok(AutoMovieEngineVector3.distance(leaned, projected) <= 1e-9);
        assert.ok(AutoMovieEngineVector3.dot(leaned, wind.mean) > AutoMovieEngineVector3.dot(direction, wind.mean));
      }
    }
  }
});

/**
 * A chain body's link lengths, head to tail, from its lowered rig at rest: the
 * head's link to the first hinge, each hinge to the next, the last to the tail
 * tip `length` behind the snout.
 *
 * @param entity The lowered archetype.
 * @param count Its links.
 * @param length Snout to tail tip, metres.
 * @returns The links' lengths.
 */
function chainLinks(entity: IAutoMovieEntity, count: number, length: number): number[] {
  const rest = chainRest(entity);
  const joints: number[] = [
    0,
    ...Array.from({ length: count - 1 }, (_, i): number => rest[`segment${i + 1}`]!.position.z),
    -length,
  ];
  return joints.slice(1).map((z: number, i: number): number => joints[i]! - z);
}

/**
 * A chain body's hinges, head to tail: one fewer than its links.
 *
 * @param count Its links.
 * @returns The hinges' link names.
 */
function chainHinges(count: number): string[] {
  return Array.from({ length: count - 1 }, (_, i): string => `segment${i + 1}`);
}

/**
 * A chain body's link frames at rest, its root at the origin. The snout, where
 * `chainLinks` starts the head's link, lies at `Z = 0` on the first hinge's
 * line along `+Z`.
 *
 * @param entity The lowered archetype.
 * @returns Each link's frame.
 */
function chainRest(entity: IAutoMovieEntity): ReturnType<ReturnType<typeof AutoMovieEngineEntity.prepare>["pose"]>["links"] {
  return AutoMovieEngineEntity.prepare(entity).pose({
    root: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    links: {},
    travels: {},
  }).links;
}

/** A placement off the origin, turned 30 degrees about `+Y`. */
const PLACEMENT = {
  position: { x: 2, y: 0.5, z: -1 },
  rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(30),
};
