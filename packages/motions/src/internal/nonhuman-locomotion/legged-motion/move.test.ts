import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeDog, AutoMovieArchetypeHorse, AutoMovieArchetypeQuadruped, AutoMovieArchetypeQuadrupedEntity, type AutoMovieArchetype, AutoMovieArchetypeEquineGait, type AutoMovieArchetypeQuadrupedGait } from "@automovie/archetypes";
import { AutoMovieEngineEntity, AutoMovieEngineMotionTrajectoryPlanner, AutoMovieEngineQuaternion, AutoMovieEngineVector3, AutoMovieEngineKeyframeSearch, AutoMovieEngineMotionChain, AutoMovieEngineFilmTolerance, AutoMovieEnginePhysics, AutoMovieEngineWorld } from "@automovie/engine";
import type { IAutoMovieQuaternion, IAutoMovieVector3, AutoMovieQuadrupedLink, IAutoMovieArticulatedRig, IAutoMovieEffector, IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieMotionLegged, IAutoMovieMotionLeggedMoved, IAutoMovieMotionPose, IAutoMovieMotionTrajectory, IAutoMovieModel, IAutoMovieModelPart, IAutoMoviePhysicalShape, IAutoMovieRigidTransform, IAutoMovieMotionGround, IAutoMovieWorldGroundSample, IAutoMovieWorldSurface } from "@automovie/interface";
import { move as leggedMove } from "./move";
import type { ILeggedMovePreparation } from "../ILeggedMovePreparation";
import { requireArchetypeFixture } from "../../test/requireArchetypeFixture";

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean | (() => boolean)): void {
  assert.ok(typeof condition === "function" ? condition() : condition, title);
}

/**
 * A steady trot reflects paired joint frames half a stride apart.
 *
 * Scenarios:
 *
 * 1. The stock horse and dog reflect both limb pairs halfway through stance.
 * 2. Both bodies reflect both swings at a quarter, a half and three quarters of
 *    swing, including the horse's hind swing whose stifle lies on opposite
 *    sides of the line from the hip to the fetlock at lift-off and touchdown.
 * 3. Around the second where that stifle crosses the line, found by bisection, the
 *    joints keep their mirrored frames and turn less than 0.005 radians over
 *    100 microseconds.
 */
describe("legged mirrored pose", () => {
  test("a steady trot reflects paired joint frames half a stride apart", () => {
    const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
    verify(horse, horse.dimensions.withersHeight!, 3.6);
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(
      {
        mass: 22,
        cohort: "pet",
        tempo: 0,
        collar: {
          width: 0.02,
          thickness: 0.003,
          leadLength: 0.6,
          leadRadius: 0.004,
        },
      },
      43,
    ));
    verify(dog, dog.dimensions.withersHeight!, 2.69);
  });


  function verify<Affordance extends string, Dimension extends string>(
    model: AutoMovieArchetype<Affordance, Dimension>,
    withers: number,
    speed: number,
  ): void {
    const entity = AutoMovieArchetypeQuadrupedEntity.of(model);
    const reader = AutoMovieEngineEntity.prepare(entity);
    const rest = reader.pose({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      links: {},
      travels: {},
    });
    const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 10 }],
      cruise: speed,
      startSpeed: speed,
      endSpeed: speed,
    });
    if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
    const moved = leggedMove({
      table: AutoMovieArchetypeQuadruped.species(model).table,
      body: {
        withers,
        hip: rest.links.leftHindFemur.position.y,
        mass: model.properties.mass,
      },
      entity,
      trajectory: trajectory.value,
    });
    if (!moved.success) throw new Error(moved.reason);
    const { plan, footfalls } = moved;
    for (const limb of ["Fore", "Hind"] as const) {
      const left = entity.effectors.find((foot) => foot.id === `left${limb}`)!;
      const right = entity.effectors.find((foot) => foot.id === `right${limb}`)!;
      const leftRows = footfalls.stances.filter(
        (row) => row.effector === left.id,
      );
      const rightRows = footfalls.stances.filter(
        (row) => row.effector === right.id,
      );
      const start = leftRows[1]!;
      const land = leftRows[2]!;
      const rightIndex = rightRows.findIndex((row) => row.start > start.start);
      const mirroredStart = rightRows[rightIndex]!;
      const mirroredLand = rightRows[rightIndex + 1]!;
      const halfPeriod: number = (land.start - start.start) / 2;
      predicate(
        `${model.archetype} ${limb} stance is half a stride apart`,
        () =>
          nclose(mirroredStart.start - start.start, halfPeriod, 1e-9) &&
          nclose(mirroredStart.end - start.end, halfPeriod, 1e-9) &&
          nclose(mirroredLand.start - land.start, halfPeriod, 1e-9),
      );

      function compare(phase: string, leftTime: number, rightTime: number): void {
        const leftPose = plan.pose(leftTime);
        const rightPose = plan.pose(rightTime);
        const first = reader.pose(leftPose);
        const second = reader.pose(rightPose);
        left.chain.forEach((link, index) => {
          const a = first.links[link];
          const b = second.links[right.chain[index]!];
          const point = AutoMovieEngineVector3.subtract(
            a.position,
            leftPose.root.position,
          );
          const mirrored = AutoMovieEngineVector3.subtract(
            b.position,
            rightPose.root.position,
          );
          const reflected: IAutoMovieVector3 = {
            x: -point.x,
            y: point.y,
            z: point.z,
          };
          const q: IAutoMovieQuaternion = a.rotation;
          const rotation: IAutoMovieQuaternion = {
            x: q.x,
            y: -q.y,
            z: -q.z,
            w: q.w,
          };
          predicate(
            `${model.archetype} ${link} mirrors during ${phase}`,
            () =>
              vclose(mirrored, reflected, 1e-7) &&
              qclose(b.rotation, rotation, 1e-12),
          );
        });
      }
      const stand: number = (start.start + start.end) / 2;
      compare("stance", stand, stand + halfPeriod);
      for (const progress of [0.25, 0.5, 0.75]) {
        const time: number = start.end + (land.start - start.end) * progress;
        compare(`swing ${progress}`, time, time + halfPeriod);
      }
      if (model.archetype === "horse" && limb === "Hind") {
        // The stifle's side of the line from the hip to the fetlock, about the
        // hindquarters' lateral axis.
        const side = (seconds: number): number => {
          const posed = reader.pose(plan.pose(seconds));
          const hip = posed.links[left.chain[0]!].position;
          const fetlock = posed.links[left.chain[3]!].position;
          return AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.cross(
              AutoMovieEngineQuaternion.rotateVector(
                posed.links.hindquarters.rotation,
                { x: 1, y: 0, z: 0 },
              ),
              AutoMovieEngineVector3.subtract(fetlock, hip),
            ),
            AutoMovieEngineVector3.subtract(
              posed.links[left.chain[1]!].position,
              hip,
            ),
          );
        };
        let low: number = start.end + 1e-6;
        let high: number = land.start - 1e-6;
        predicate(
          "the hind swing's stifle lies on opposite sides of the hip-to-fetlock line at its ends",
          () => side(low) * side(high) < 0,
        );
        const lifted: number = Math.sign(side(low));
        for (let i: number = 0; i < 48; ++i) {
          const middle: number = (low + high) / 2;
          if (Math.sign(side(middle)) === lifted) low = middle;
          else high = middle;
        }
        const straight: number = (low + high) / 2;
        const earlier: number = straight - 0.00005;
        const later: number = straight + 0.00005;
        compare("before the straight point", earlier, earlier + halfPeriod);
        compare("after the straight point", later, later + halfPeriod);
        const before = reader.pose(plan.pose(earlier));
        const after = reader.pose(plan.pose(later));
        for (const link of left.chain)
          predicate(
            `${link} turns less than 0.005 radians across the straight point`,
            () =>
              AutoMovieEngineQuaternion.angle(
                before.links[link].rotation,
                after.links[link].rotation,
              ) < 0.005,
          );
      }
    }
  }
});

/**
 * A horse moved along a trajectory keeps each planted hoof still on the ground,
 * bobs its trunk by the gait's closed form, stands still at a halt and holds
 * its first and last poses outside its window.
 *
 * Scenarios:
 *
 * 1. Moving a 30 m straight from a stand to a stand at a 3.6 m/s cruise, every
 *    hoof stays at one world point from its touchdown to its lift-off, on the
 *    ground.
 * 2. The cruise is trotted, and there the root lies `bob * withers / 2 * (1 -
 *    cos(4 pi phase))` below the trajectory's placement, `phase` the published
 *    stride clock's share.
 * 3. The first pose reads the trajectory at the requested second alone. Standing at
 *    the start, the root is the trajectory's placement and the neck and the tail at
 *    rest; accelerating away, each of the tail's three links swings off its carriage.
 * 4. A swinging hoof rises above the ground.
 * 5. Before the plan's start it holds its first pose, and after its end its last.
 * 6. The same props give the same poses twice, and reads forward, backward and
 *    shuffled agree.
 * 7. Missing or incompatible joints refuse on their input axes. The neck and tail
 *    cannot compete with planting or each other, and a tail may not fork.
 * 8. Cantering a 10 m left-hand circle at 5 m/s with `lean`, the body rolls by
 *    `atan(v² κ / g)` about its long axis, and every planted hoof stays put.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the hoof locking, the bob's closed form, the halt, the swing, the held ends, the determinism and the three refusals checked.
 * @evidence contracts/development/testing.md#behavioral-verification Moves a real horse's entity on its measured table along a planned trajectory and poses the returned plan through the engine's entity reader.
 * @evidence contracts/development/testing.md#independent-expectations A planted foot does not slide (foot locking); the trunk's sink is the table's bob read by its documented closed form on the published clock; a stand has zero speed, so no share of the gait's motion; an entity plan holds its first and last poses outside its window.
 */
describe("legged move", () => {
  test("a steady trot reflects paired joint frames half a stride apart", () => {
    const horse: Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, { success: true }>["value"] =
      requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
    const entity: IAutoMovieEntity<AutoMovieQuadrupedLink> =
      AutoMovieArchetypeQuadrupedEntity.of(horse);
    const prepared: IAutoMovieEntity.IPrepared<AutoMovieQuadrupedLink, string> =
      AutoMovieEngineEntity.prepare(entity);
    const rest: IAutoMovieEntity.IPosed<AutoMovieQuadrupedLink, string> =
      prepared.pose({
        root: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        links: {},
        travels: {},
      });
    const withers: number = horse.dimensions.withersHeight!;
    const planned: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: 30 }],
        cruise: 3.6,
        acceleration: 1,
        deceleration: 1,
      });
    if (!planned.success) throw new Error(planned.errors[0]!.reason);
    const trajectory: IAutoMovieMotionTrajectory.IPlan = planned.value;
    let sampledTimes: number[] | undefined;
    const props: IAutoMovieMotionLegged.IMove<
      AutoMovieArchetypeQuadrupedGait.Gait,
      string,
      AutoMovieQuadrupedLink
    > = {
      table: AutoMovieArchetypeEquineGait.TABLE,
      body: { withers, hip: rest.links.leftHindFemur.position.y, mass: 500 },
      trajectory: {
        ...trajectory,
        at: (seconds: number): IAutoMovieMotionTrajectory.IState => {
          sampledTimes?.push(seconds);
          return trajectory.at(seconds);
        },
      },
      entity,
      neck: "neck",
      tail: "tail",
    };
    const moved: IAutoMovieMotionLeggedMoved<
      AutoMovieArchetypeQuadrupedGait.Gait,
      string,
      AutoMovieQuadrupedLink
    > = move(props);
    const plan: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> = moved.plan;
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    sampledTimes = [];
    const standing: IAutoMovieMotionPose<AutoMovieQuadrupedLink> =
      plan.pose(plan.start);
    equals(
      "the body and tail share one trajectory read at the displayed second",
      sampledTimes,
      [plan.start],
    );
    sampledTimes = undefined;
    // The reach stops within its own tolerance of the target; ten of them bound
    // what the attitude kept and the plant's ground read add.
    const reach: number = 10 * AutoMovieEngineMotionChain.REACH_TOLERANCE;

    // 1. Hoof locking on the ground.
    const straight: ILocking = locking(prepared, moved);
    predicate(
      `every planted hoof stays at one point (worst ${straight.slide} m, ${straight.worst})`,
      straight.slide <= reach,
    );
    predicate(
      `every planted hoof stands on the ground (worst ${straight.height} m)`,
      straight.height <= reach,
    );

    // 2. The bob's closed form at the cruise.
    const bob: number = AutoMovieArchetypeEquineGait.TABLE.gaits.trot!.bob;
    const cruising: number[] = [];
    for (let t: number = plan.start; t < plan.end; t += 1 / 30)
      if (trajectory.at(t).speed === 3.6) cruising.push(t);
    predicate("the trajectory cruises", cruising.length > 0);
    const strides: IAutoMovieMotionLegged.IStride<AutoMovieArchetypeQuadrupedGait.Gait>[] =
      moved.footfalls.strides;
    const strideAfter: (t: number) => number =
      AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        strides.length,
        (index: number): number => strides[index]!.start,
      );
    predicate(
      "the cruise is trotted",
      cruising.every(
        (t: number): boolean => strides[strideAfter(t) - 1]!.gait === "trot",
      ),
    );
    // The bob's sink below the trajectory's placement at a second of the cruise.
    const bobbed: (t: number) => number = (t: number): number => {
      const turns: number = moved.footfalls.cycle.turns(t);
      const phase: number = turns - Math.floor(turns);
      return (
        trajectory.at(t).placement.translation.y -
        ((bob * withers) / 2) * (1 - Math.cos(4 * Math.PI * phase))
      );
    };
    predicate(
      "the trunk never rises above the trot's bob",
      cruising.every(
        (t: number): boolean => plan.pose(t).root.position.y <= bobbed(t) + 1e-12,
      ),
    );
    // At the reference fore's mid-stance the planted feet stand under their
    // joints, so no leg caps the body and the bob alone sets its height.
    const middles: number[] = moved.footfalls.stances
      .filter(
        (s: IAutoMovieMotionLegged.IStance): boolean =>
          s.effector === "leftFore" &&
          cruising.length > 0 &&
          s.start >= cruising[0]! &&
          s.end <= cruising[cruising.length - 1]!,
      )
      .map((s: IAutoMovieMotionLegged.IStance): number => (s.start + s.end) / 2);
    predicate(
      "at mid-stance the trunk sinks by the trot's bob alone",
      middles.length > 0 &&
        middles.every(
          (t: number): boolean =>
            Math.abs(plan.pose(t).root.position.y - bobbed(t)) <= 1e-12,
        ),
    );

    // 3. A stand is still.
    equals(
      "standing, the root is the trajectory's placement",
      standing.root.position,
      trajectory.at(plan.start).placement.translation,
    );
    predicate(
      "standing, the neck is at rest",
      qclose(standing.links.neck!, identity, 1e-12),
    );
    const caudal = ["tail", "tailMiddle", "tailTip"] as const;
    for (const link of caudal)
      predicate(
        `standing, the tail hangs at rest at ${link}`,
        qclose(standing.links[link]!, identity, 1e-9),
      );
    // Accelerating at 1 m/s² from the stand, the tail swings off its rigid
    // carriage: a driven damped chain leaves rest, each link turning on its
    // own joint, so it curls rather than swinging stiff from the dock.
    for (const link of caudal) {
      const swung: number = Math.max(
        ...[0.5, 1, 1.5, 2].map((t: number): number =>
          AutoMovieEngineQuaternion.angle(
            plan.pose(plan.start + t).links[link]!,
            identity,
          ),
        ),
      );
      predicate(
        `accelerating, the tail's ${link} swings behind its carriage (${swung})`,
        swung > 0,
      );
    }

    // 4. A swing rises.
    const swing: IAutoMovieMotionLegged.IStance = moved.footfalls.stances.find(
      (s: IAutoMovieMotionLegged.IStance): boolean =>
        s.effector === "leftFore" && s.start > plan.start + 2,
    )!;
    const before: IAutoMovieMotionLegged.IStance = moved.footfalls.stances
      .filter(
        (s: IAutoMovieMotionLegged.IStance): boolean =>
          s.effector === "leftFore" && s.end <= swing.start,
      )
      .at(-1)!;
    const swingPose = plan.pose((before.end + swing.start) / 2);
    predicate(
      "a swinging hoof rises above the ground",
      prepared.pose(swingPose).effectors.leftFore!.position.y > reach,
    );

    // 5. Held ends.
    equals(
      "before the start, the first pose",
      JSON.stringify(plan.pose(plan.start - 1)),
      JSON.stringify(plan.pose(plan.start)),
    );
    equals(
      "after the end, the last pose",
      JSON.stringify(plan.pose(plan.end + 1)),
      JSON.stringify(plan.pose(plan.end)),
    );

    // 6. Determinism.
    const seconds: number[] = Array.from(
      { length: 24 },
      (_: unknown, k: number): number =>
        plan.start + (k * (plan.end - plan.start)) / 23,
    );
    const again: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> =
      move(props).plan;
    const forward: string[] = seconds.map((t: number): string =>
      JSON.stringify(plan.pose(t)),
    );
    equals(
      "the same props give the same poses",
      seconds.map((t: number): string => JSON.stringify(again.pose(t))),
      forward,
    );
    const reversed: string[] = [...seconds]
      .reverse()
      .map((t: number): string => JSON.stringify(plan.pose(t)))
      .reverse();
    const shuffled: string[] = new Array<string>(seconds.length);
    for (let i: number = 0; i < seconds.length; ++i) {
      const k: number = (i * 37) % seconds.length;
      shuffled[k] = JSON.stringify(plan.pose(seconds[k]!));
    }
    equals("reads backward agree", reversed, forward);
    equals("reads shuffled agree", shuffled, forward);

    // 7. Refusals.
    type Move = IAutoMovieMotionLegged.IMove<
      AutoMovieArchetypeQuadrupedGait.Gait,
      string,
      AutoMovieQuadrupedLink
    >;
    const axis: (changed: Partial<Move>) => string | null = (
      changed: Partial<Move>,
    ): string | null => {
      const result: ILeggedMovePreparation<
        AutoMovieArchetypeQuadrupedGait.Gait,
        string,
        AutoMovieQuadrupedLink
      > = leggedMove({ ...props, ...changed });
      return result.success ? null : result.axis;
    };
    equals(
      "a missing limb effector",
      axis({
        entity: {
          ...entity,
          effectors: entity.effectors.filter(
            (e: IAutoMovieEffector<AutoMovieQuadrupedLink>): boolean =>
              e.id !== "leftFore",
          ),
        },
      }),
      "entity.effectors",
    );
    equals(
      "a neck the rig lacks",
      axis({ neck: "nose" as AutoMovieQuadrupedLink }),
      "neck",
    );
    equals(
      "a neck driven by a planted limb",
      axis({ neck: "leftHindFemur" }),
      "neck",
    );
    equals(
      "a tail on the same joint as the neck",
      axis({ tail: "neck" }),
      "tail",
    );
    equals(
      "a tail that would turn the roots of planted limbs",
      axis({ tail: "hindquarters" }),
      "tail",
    );
    equals(
      "a tail whose last link has no body centre",
      axis({
        entity: {
          ...entity,
          bodies: entity.bodies.filter(
            (
              body: IAutoMovieEntity<AutoMovieQuadrupedLink>["bodies"][number],
            ): boolean => body.link !== "tailTip",
          ),
        },
      }),
      "tail",
    );
    equals(
      "a tail that forks",
      axis({
        entity: {
          ...entity,
          rig: {
            ...entity.rig,
            bones: entity.rig.bones.map(
              (
                bone: IAutoMovieArticulatedRig.IBone<AutoMovieQuadrupedLink>,
              ): IAutoMovieArticulatedRig.IBone<AutoMovieQuadrupedLink> =>
                bone.bone === "tailTip" ? { ...bone, parent: "tail" } : bone,
            ),
          },
        },
      }),
      "tail",
    );
    equals(
      "a chain link off a spherical joint",
      axis({
        entity: {
          ...entity,
          rig: {
            ...entity.rig,
            bones: entity.rig.bones.map(
              (
                bone: IAutoMovieArticulatedRig.IBone<AutoMovieQuadrupedLink>,
              ): IAutoMovieArticulatedRig.IBone<AutoMovieQuadrupedLink> =>
                bone.bone === "leftForeCannon"
                  ? { ...bone, joint: { type: "fixed" } }
                  : bone,
            ),
          },
        },
      }),
      "entity.rig",
    );

    // 8. Leaning into a left-hand circle.
    const circled: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "turn", radius: 10, angle: 360 }],
        cruise: 5,
        startSpeed: 5,
        endSpeed: 5,
      });
    if (!circled.success) throw new Error(circled.errors[0]!.reason);
    const leaning: IAutoMovieMotionLeggedMoved<
      AutoMovieArchetypeQuadrupedGait.Gait,
      string,
      AutoMovieQuadrupedLink
    > = move({ ...props, trajectory: circled.value, lean: true });
    // The steady-turn balance, degrees: atan(v² κ / g) with standard gravity
    // 9.80665 m/s² (3rd CGPM, 1901), toward the inside, about the long axis.
    const balance: number = (Math.atan((5 * 5) / 10 / 9.80665) * 180) / Math.PI;
    const roll: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(-balance);
    const midway: number = (leaning.plan.start + leaning.plan.end) / 2;
    predicate(
      "on the circle the body leans by the steady-turn balance",
      qclose(
        leaning.plan.pose(midway).root.rotation,
        AutoMovieEngineQuaternion.multiply(
          circled.value.at(midway).placement.rotation,
          roll,
        ),
        1e-9,
      ),
    );
    const circle: ILocking = locking(prepared, leaning);
    predicate(
      `leaning, every planted hoof stays at one point (worst ${circle.slide} m, ${circle.worst})`,
      circle.slide <= reach,
    );
  });


  /* The worst slide and height of a planted sole over a movement's stances. */
  interface ILocking {
    slide: number;
    height: number;
    worst: string;
  }

  /*
   * Each stance's sole at its touchdown and lift-off against its middle, posed
   * through the engine's entity reader: a locked foot does not move.
   */
  function locking(
    prepared: IAutoMovieEntity.IPrepared<AutoMovieQuadrupedLink, string>,
    moved: IAutoMovieMotionLeggedMoved<
      AutoMovieArchetypeQuadrupedGait.Gait,
      string,
      AutoMovieQuadrupedLink
    >,
  ): ILocking {
    const plan = moved.plan;
    const result: ILocking = { slide: 0, height: 0, worst: "" };
    for (const stance of moved.footfalls.stances) {
      if (stance.start <= plan.start || !(stance.end < plan.end)) continue;
      const effector: string = stance.effector;
      const sole = (seconds: number): IAutoMovieVector3 =>
        prepared.pose(plan.pose(seconds)).effectors[effector]!.position;
      const middle: IAutoMovieVector3 = sole((stance.start + stance.end) / 2);
      for (const second of [stance.start, stance.end]) {
        const p: IAutoMovieVector3 = sole(second);
        const d: number = Math.hypot(
          p.x - middle.x,
          p.y - middle.y,
          p.z - middle.z,
        );
        if (d > result.slide) {
          result.slide = d;
          result.worst = `${stance.effector} at ${second} s`;
        }
      }
      result.height = Math.max(result.height, Math.abs(middle.y));
    }
    return result;
  }

  function move(
    props: IAutoMovieMotionLegged.IMove<
      AutoMovieArchetypeQuadrupedGait.Gait,
      string,
      AutoMovieQuadrupedLink
    >,
  ): IAutoMovieMotionLeggedMoved<
    AutoMovieArchetypeQuadrupedGait.Gait,
    string,
    AutoMovieQuadrupedLink
  > {
    const result: ILeggedMovePreparation<
      AutoMovieArchetypeQuadrupedGait.Gait,
      string,
      AutoMovieQuadrupedLink
    > = leggedMove(props);
    if (!result.success) throw new Error(`${result.axis}: ${result.reason}`);
    return result;
  }
});

/**
 * A legged plan whose trajectory ends moving ends with the trajectory, its feet in the
 * air still swinging forward to the landings their gait gives them.
 *
 * Scenarios:
 *
 * 1. A stock dog trotting at 2.69 m/s and a stock horse trotting at 3.6 m/s down
 *    a 6 m straight that ends at speed end their plans at the trajectory's end.
 * 2. Every sole stays on or above the floor, within 1e-9 m, and the trunk stays
 *    above half its standing height, at every 120th of a second.
 * 3. Each foot's last stance lands after the trajectory's end, and a foot that
 *    lifted before the end is in the air at the end, ahead of its lift-off
 *    plant and moving forward.
 * 4. No cue is named after the plan's end.
 */
describe("legged moving end", () => {
  test("a legged plan whose trajectory ends moving ends with the trajectory, its feet in the", () => {
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(
      { mass: 22, cohort: "pet", tempo: 0 },
      43,
    ));
    verify(dog, dog.dimensions.withersHeight!, 2.69);
    const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
    verify(horse, horse.dimensions.withersHeight!, 3.6);
  });


  function verify<Affordance extends string, Dimension extends string>(
    model: AutoMovieArchetype<Affordance, Dimension>,
    withers: number,
    speed: number,
  ): void {
    const entity = AutoMovieArchetypeQuadrupedEntity.of(model);
    const reader = AutoMovieEngineEntity.prepare(entity);
    const rest = reader.pose({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      links: {},
      travels: {},
    });
    const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 6 }],
      cruise: speed,
      startSpeed: speed,
      endSpeed: speed,
    });
    if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
    const ending: number = trajectory.value.knots[trajectory.value.knots.length - 1]!;
    const moved = leggedMove({
      table: AutoMovieArchetypeQuadruped.species(model).table,
      body: {
        withers,
        hip: rest.links.leftHindFemur.position.y,
        mass: model.properties.mass,
      },
      entity,
      trajectory: trajectory.value,
    });
    if (!moved.success) throw new Error(moved.reason);
    const { plan, footfalls } = moved;
    const name: string = `${model.archetype} at ${speed} m/s`;
    predicate(
      `${name} ends with its trajectory`,
      nclose(plan.end, ending, 1e-12),
    );

    let sole: number = Infinity;
    let trunk: number = Infinity;
    for (let i: number = 0; plan.start + i / 120 <= plan.end; ++i) {
      const posed = reader.pose(plan.pose(plan.start + i / 120));
      trunk = Math.min(trunk, posed.links.trunk.position.y);
      for (const foot of entity.effectors)
        sole = Math.min(sole, posed.effectors[foot.id]!.position.y);
    }
    predicate(
      `${name} keeps every sole on or above the floor (lowest ${sole} m)`,
      sole >= -1e-9,
    );
    predicate(
      `${name} keeps its trunk above half its standing height (lowest ${trunk} m)`,
      trunk > rest.links.trunk.position.y / 2,
    );

    for (const foot of entity.effectors) {
      const own: IAutoMovieMotionLegged.IStance[] = footfalls.stances.filter(
        (stance: IAutoMovieMotionLegged.IStance): boolean =>
          stance.effector === foot.id,
      );
      const final: IAutoMovieMotionLegged.IStance = own[own.length - 1]!;
      predicate(
        `${name} ${foot.id} lands its last stance after the trajectory's end`,
        final.start > ending,
      );
      const lifted: IAutoMovieMotionLegged.IStance = own[own.length - 2]!;
      if (!(lifted.end < ending)) continue;
      function at(seconds: number): IAutoMovieVector3 {
        return reader.pose(plan.pose(seconds)).effectors[foot.id]!.position;
      }
      const off: IAutoMovieVector3 = at(lifted.end);
      const now: IAutoMovieVector3 = at(ending);
      const before: IAutoMovieVector3 = at(ending - 1 / 120);
      predicate(
        `${name} ${foot.id} swings forward at the end, ahead of its lift-off`,
        now.y > 0 && now.z > off.z && now.z >= before.z,
      );
    }
    predicate(
      `${name} names no cue after its end`,
      footfalls.instants.every(
        (instant: { time: number }): boolean => instant.time <= plan.end,
      ),
    );
  }
});

/**
 * A stock dog's paws touch the ground as the film shows them: its drawn paw
 * solids, not only its effectors.
 *
 * Scenarios:
 *
 * 1. Walking 0.75 m/s and trotting 2.69 m/s along 6 m straights that end at
 *    speed, every drawn paw solid stays above the ground within a rigid
 *    contact's press (2 mm) at every 60th of a second, to the plan's end.
 * 2. Through each interior stance, a planted paw's lowest point stays within a
 *    planted foot's slip (5 mm) of where it touched down and within 2 mm of
 *    the ground.
 */
describe("legged paw contact", () => {
  test("a legged plan whose trajectory ends moving ends with the trajectory, its feet in the air still swinging forward to the landings their gait gives them", () => {
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(
      { mass: 22, cohort: "pet", tempo: 0 },
      43,
    ));
    const entity = AutoMovieArchetypeQuadrupedEntity.of(dog);
    const prepared = AutoMovieEngineEntity.prepare(entity);
    const draw = AutoMovieEngineEntity.prepareDraw(dog, prepared);
    const rest = prepared.pose({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      links: {},
      travels: {},
    });
    const paws = dog
      .shapes()
      .filter((shape: IAutoMoviePhysicalShape): boolean =>
        shape.id.endsWith("Pastern"),
      )
      .map((shape) => ({
        shape,
        bounds: AutoMovieEnginePhysics.preparePhysicalShapeBoundsFromFrame(shape),
        rest: dog.parts.find((part: IAutoMovieModelPart) => part.id === shape.id)!
          .transform!,
      }));
    // The lowest point of a paw solid as the drawn model places its part.
    function lowest(
      drawn: IAutoMovieModel,
      root: IAutoMovieRigidTransform,
      paw: (typeof paws)[number],
    ): IAutoMovieVector3 {
      const { shape, rest, bounds } = paw;
      const drawnPart: IAutoMovieModelPart = drawn.parts.find(
        (part: IAutoMovieModelPart): boolean => part.id === shape.id,
      )!;
      // The solid moves with its part, from the part's rest frame to its drawn
      // one, and the drawn model stands at the pose's root.
      const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        drawnPart.transform!.rotation,
        AutoMovieEngineQuaternion.inverse(rest.rotation),
      );
      const local: IAutoMovieRigidTransform = {
        position: AutoMovieEngineVector3.add(
          drawnPart.transform!.translation,
          AutoMovieEngineQuaternion.rotateVector(
            turn,
            AutoMovieEngineVector3.subtract(
              shape.transform.position,
              rest.translation,
            ),
          ),
        ),
        rotation: AutoMovieEngineQuaternion.multiply(
          turn,
          shape.transform.rotation,
        ),
      };
      const world = bounds(
        AutoMovieEngineVector3.add(
          root.position,
          AutoMovieEngineQuaternion.rotateVector(root.rotation, local.position),
        ),
        AutoMovieEngineQuaternion.multiply(root.rotation, local.rotation),
      );
      return {
        x: (world.min.x + world.max.x) / 2,
        y: world.min.y,
        z: (world.min.z + world.max.z) / 2,
      };
    }
    for (const speed of [0.75, 2.69]) {
      const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: 6 }],
        cruise: speed,
        startSpeed: speed,
        endSpeed: speed,
      });
      if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
      const moved = leggedMove({
        table: AutoMovieArchetypeQuadruped.species(dog).table,
        body: {
          withers: dog.dimensions.withersHeight!,
          hip: rest.links.leftHindFemur.position.y,
          mass: dog.properties.mass,
        },
        entity,
        trajectory: trajectory.value,
      });
      if (!moved.success) throw new Error(moved.reason);
      const { plan, footfalls } = moved;
      let deepest: number = Infinity;
      for (let i: number = 0; plan.start + i / 60 <= plan.end; ++i) {
        const pose = plan.pose(plan.start + i / 60);
        const drawn: IAutoMovieModel = draw(pose);
        for (const paw of paws)
          deepest = Math.min(deepest, lowest(drawn, pose.root, paw).y);
      }
      predicate(
        `at ${speed} m/s no paw sinks into the ground (deepest ${deepest} m)`,
        deepest >= -AutoMovieEngineFilmTolerance.RIGID,
      );
      for (const stance of footfalls.stances) {
        if (stance.start <= plan.start || !(stance.end < plan.end)) continue;
        const paw = paws.find(
          ({ shape }): boolean => shape.id === `${stance.effector}Pastern`,
        )!;
        function at(seconds: number): IAutoMovieVector3 {
          const pose = plan.pose(seconds);
          return lowest(draw(pose), pose.root, paw);
        }
        const landed: IAutoMovieVector3 = at(stance.start);
        let slip: number = 0;
        let height: number = 0;
        for (let k: number = 0; k <= 10; ++k) {
          const now: IAutoMovieVector3 = at(
            stance.start + ((stance.end - stance.start) * k) / 10,
          );
          slip = Math.max(
            slip,
            Math.hypot(now.x - landed.x, now.z - landed.z),
          );
          height = Math.max(height, Math.abs(now.y));
        }
        predicate(
          `at ${speed} m/s the ${stance.effector} paw stays planted from ${stance.start} s (slip ${slip} m, height ${height} m)`,
          slip <= AutoMovieEngineFilmTolerance.SLIP &&
            height <= AutoMovieEngineFilmTolerance.RIGID,
        );
      }
    }
  });
});

/**
 * A stock horse and dog keep every planted sole still, on the ground and at its
 * touchdown attitude through its whole stance.
 *
 * Scenarios:
 *
 * 1. At a walk and a trot along a straight trajectory, each sole planted between the
 *    plan's ends stays within 1e-9 m of its touchdown position and of the level
 *    ground at every twentieth of its stance.
 * 2. The sole keeps its touchdown attitude within 1e-9 rad at the same times,
 *    including late stance, where the horse's hind and the dog's fore legs
 *    reach farthest.
 */
describe("legged planted soles", () => {
  test("a stock horse and dog keep every planted sole still, on the ground and at its", () => {
    const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(
      { mass: 22, cohort: "pet", tempo: 0 },
      43,
    ));
    for (const speed of [1.5, 3.6])
      verify(horse, horse.dimensions.withersHeight!, speed);
    for (const speed of [0.75, 2.69])
      verify(dog, dog.dimensions.withersHeight!, speed);
  });


  function verify<Affordance extends string, Dimension extends string>(
    model: AutoMovieArchetype<Affordance, Dimension>,
    withers: number,
    speed: number,
  ): void {
    const entity = AutoMovieArchetypeQuadrupedEntity.of(model);
    const reader = AutoMovieEngineEntity.prepare(entity);
    const rest = reader.pose({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      links: {},
      travels: {},
    });
    const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 10 }],
      cruise: speed,
      startSpeed: speed,
      endSpeed: speed,
    });
    if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
    const moved = leggedMove({
      table: AutoMovieArchetypeQuadruped.species(model).table,
      body: {
        withers,
        hip: rest.links.leftHindFemur.position.y,
        mass: model.properties.mass,
      },
      entity,
      trajectory: trajectory.value,
    });
    if (!moved.success) throw new Error(moved.reason);
    const { plan, footfalls } = moved;

    let slip: number = 0;
    let height: number = 0;
    let turn: number = 0;
    let worst: string = "";
    let stances: number = 0;
    for (const stance of footfalls.stances) {
      if (stance.start <= plan.start || !(stance.end < plan.end)) continue;
      ++stances;
      const sole = (seconds: number): IAutoMovieRigidTransform =>
        reader.pose(plan.pose(seconds)).effectors[stance.effector]!;
      const landed: IAutoMovieRigidTransform = sole(stance.start);
      for (let i: number = 0; i <= 20; ++i) {
        const seconds: number =
          stance.start + ((stance.end - stance.start) * i) / 20;
        const now: IAutoMovieRigidTransform = sole(seconds);
        const away: number = AutoMovieEngineVector3.distance(
          now.position,
          landed.position,
        );
        if (away > slip) {
          slip = away;
          worst = `${stance.effector} at ${seconds} s`;
        }
        height = Math.max(height, Math.abs(now.position.y));
        turn = Math.max(
          turn,
          AutoMovieEngineQuaternion.angle(now.rotation, landed.rotation),
        );
      }
    }
    const name: string = `${model.archetype} at ${speed} m/s`;
    predicate(
      `${name} plants interior stances`,
      () => stances >= 8,
    );
    predicate(
      `${name} keeps each planted sole at its touchdown (worst ${slip} m, ${worst})`,
      () => slip <= 1e-9,
    );
    predicate(
      `${name} keeps each planted sole on the ground (worst ${height} m)`,
      () => height <= 1e-9,
    );
    predicate(
      `${name} keeps each planted sole's attitude (worst ${turn} rad)`,
      () => turn <= 1e-9,
    );
  }
});

/**
 * The stock horse and dog shape their swing without moving an authored plant.
 *
 * Scenarios:
 *
 * 1. The stock entity with swing folds changes the midpoint articulation of each
 *    leg in a walk and a trot. Its planned stance windows, event times, and the
 *    resolved sole positions and rotations agree with the same rig without the
 *    fold annotation.
 * 2. Plant and lift-off quaternions are identical. The nearby swing joins them
 *    continuously, and the same times read backwards give the same pose.
 * 3. In the horse's and the dog's trot, every link of each leg turns continuously
 *    through one whole swing: splitting the swing's fastest 2 ms step into
 *    sixteen leaves no sixteenth with more than a quarter of that step's turn,
 *    so no closure branch jumps.
 * 4. A fold naming the chain's first or tip link instead of its next-to-last
 *    refuses on `entity.effectors.swingFold` at its effector.
 */
describe("legged swing fold", () => {
  test("a stock horse and dog keep every planted sole still, on the ground and at its touchdown attitude through its whole stance", () => {
    const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(
      {
        mass: 22,
        cohort: "pet",
        tempo: 0,
        collar: {
          width: 0.02,
          thickness: 0.003,
          leadLength: 0.6,
          leadRadius: 0.004,
        },
      },
      43,
    ));
    verify(horse, horse.dimensions.withersHeight!, 1.5, false);
    verify(horse, horse.dimensions.withersHeight!, 3.6, true);
    verify(dog, dog.dimensions.withersHeight!, 0.75, false);
    verify(dog, dog.dimensions.withersHeight!, 2.69, true);
    refuse(horse, horse.dimensions.withersHeight!);
  });


  function refuse<Affordance extends string, Dimension extends string>(
    model: AutoMovieArchetype<Affordance, Dimension>,
    withers: number,
  ): void {
    const entity = AutoMovieArchetypeQuadrupedEntity.of(model);
    const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 3 }],
      cruise: 1.5,
      startSpeed: 1.5,
      endSpeed: 1.5,
    });
    if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
    for (const [label, change] of [
      [
        "a fold on the chain's first link",
        (fold: IAutoMovieEffector.ISwingFold<AutoMovieQuadrupedLink>) => ({
          ...fold,
          link: "leftHindFemur" as const,
        }),
      ],
      [
        "a fold on the chain's tip link",
        (fold: IAutoMovieEffector.ISwingFold<AutoMovieQuadrupedLink>) => ({
          ...fold,
          link: "leftHindPastern" as const,
        }),
      ],
    ] as const) {
      const refused = leggedMove({
        table: AutoMovieArchetypeQuadruped.species(model).table,
        body: {
          withers,
          hip: 0.98,
          mass: model.properties.mass,
        },
        entity: {
          ...entity,
          effectors: entity.effectors.map((effector) =>
            effector.id === "leftHind"
              ? { ...effector, swingFold: change(effector.swingFold!) }
              : effector,
          ),
        },
        trajectory: trajectory.value,
      });
      predicate(
        `${label} refuses on the effector's swing fold`,
        () =>
          !refused.success &&
          refused.axis === "entity.effectors.swingFold" &&
          refused.value === "leftHind",
      );
    }
  }

  function verify<Affordance extends string, Dimension extends string>(
    model: AutoMovieArchetype<Affordance, Dimension>,
    withers: number,
    speed: number,
    dense: boolean,
  ): void {
    const entity = AutoMovieArchetypeQuadrupedEntity.of(model);
    const reader = AutoMovieEngineEntity.prepare(entity);
    const hip = reader.pose({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      links: {},
      travels: {},
    }).links.leftHindFemur.position.y;
    const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 10 }],
      cruise: speed,
      startSpeed: speed,
      endSpeed: speed,
    });
    if (!trajectory.success) throw new Error(trajectory.errors[0]!.reason);
    const props = {
      table: AutoMovieArchetypeQuadruped.species(model).table,
      body: { withers, hip, mass: model.properties.mass },
      entity,
      trajectory: trajectory.value,
    };
    const folded = leggedMove(props);
    if (!folded.success) throw new Error(folded.reason);
    const straight = leggedMove({
      ...props,
      entity: {
        ...entity,
        effectors: entity.effectors.map((effector) => {
          const original = { ...effector };
          delete original.swingFold;
          return original;
        }),
      },
    });
    if (!straight.success) throw new Error(straight.reason);
    equals(
      "folding preserves stance windows",
      folded.footfalls.stances,
      straight.footfalls.stances,
    );
    equals(
      "folding preserves motion event times",
      folded.plan.instants,
      straight.plan.instants,
    );

    const before: Map<
      number,
      IAutoMovieMotionPose<AutoMovieQuadrupedLink>
    > = new Map();
    const read = (
      seconds: number,
    ): IAutoMovieMotionPose<AutoMovieQuadrupedLink> => {
      const known = before.get(seconds);
      if (known !== undefined) return known;
      const pose = folded.plan.pose(seconds);
      before.set(seconds, pose);
      const baseline = straight.plan.pose(seconds);
      const expected = reader.pose(baseline);
      const actual = reader.pose(pose);
      for (const effector of entity.effectors) {
        const old = expected.effectors[effector.id]!;
        const sole = actual.effectors[effector.id]!;
        predicate(
          `${effector.id} preserves its world sole at ${seconds}`,
          () =>
            vclose(sole.position, old.position, 1e-9) &&
            qclose(sole.rotation, old.rotation, 1e-12),
        );
      }
      return pose;
    };

    for (const effector of entity.effectors) {
      const stances = folded.footfalls.stances.filter(
        (stance) => stance.effector === effector.id,
      );
      const joint = effector.swingFold!.link;
      let changed = false;
      stances.slice(1).forEach((stance, index) => {
        const lift = stances[index]!.end;
        const land = stance.start;
        const epsilon = 1e-7;
        if (
          lift - epsilon < folded.plan.start ||
          land + epsilon > folded.plan.end ||
          land - lift <= epsilon * 2
        )
          return;
        const middle = lift + (land - lift) / 2;
        const pose = read(middle);
        changed ||=
          AutoMovieEngineQuaternion.angle(
            pose.links[joint]!,
            straight.plan.pose(middle).links[joint]!,
          ) > 0.1;
        for (const [edge, nearby, planted] of [
          [lift, lift + epsilon, lift - epsilon],
          [land, land - epsilon, land + epsilon],
        ] as const) {
          const at = read(edge);
          const swing = read(nearby);
          const held = read(planted);
          const expectedAt = straight.plan.pose(edge);
          const expectedHeld = straight.plan.pose(planted);
          for (const link of effector.chain) {
            predicate(
              `${link} keeps its plant and edge at ${edge}`,
              () =>
                identical(at.links[link]!, expectedAt.links[link]!) &&
                identical(held.links[link]!, expectedHeld.links[link]!),
            );
            predicate(
              `${link} joins its edge at ${edge}`,
              () =>
                AutoMovieEngineQuaternion.angle(
                  at.links[link]!,
                  swing.links[link]!,
                ) < 3e-5,
            );
          }
        }
      });
      predicate(
        `${joint} follows the gait's swing fold`,
        () => changed,
      );
    }
    if (dense)
      for (const effector of entity.effectors) {
        const stances = folded.footfalls.stances.filter(
          (stance) => stance.effector === effector.id,
        );
        const lift = stances[1]!.end;
        const land = stances[2]!.start;
        const turn = (from: number, to: number): [number, string] => {
        const first = reader.pose(folded.plan.pose(from));
        const second = reader.pose(folded.plan.pose(to));
        let most = 0;
        let which = "";
        for (const link of effector.chain) {
          const angle = AutoMovieEngineQuaternion.angle(
            first.links[link].rotation,
            second.links[link].rotation,
          );
          if (angle > most) {
            most = angle;
            which = link;
          }
        }
        return [most, which];
      };
        // The fastest 2 ms step of the swing.
        const step = 0.002;
        let fastest = 0;
        let at = lift;
        for (let seconds = lift; seconds < land; seconds += step) {
          const [most] = turn(seconds, Math.min(seconds + step, land));
          if (most > fastest) {
            fastest = most;
            at = seconds;
          }
        }
        // A continuous turn spreads over sixteen sub-steps of that step; a jump
        // stays whole in one.
        let largest = 0;
        let link = "";
        const end = Math.min(at + step, land);
        for (let i = 0; i < 16; ++i) {
          const [most, which] = turn(
            at + ((end - at) * i) / 16,
            at + ((end - at) * (i + 1)) / 16,
          );
          if (most > largest) {
            largest = most;
            link = which;
          }
        }
        predicate(
          `${model.archetype} ${effector.id} turns continuously through its swing (${link} turns ${largest} of ${fastest} rad in a sixteenth of the fastest step at ${at} s)`,
          () => fastest > 0 && largest <= fastest / 4,
        );
      }
    for (const [seconds, expected] of [...before].sort(([a], [b]) => b - a)) {
      const actual = folded.plan.pose(seconds);
      predicate(
        `reading ${seconds} in reverse preserves the full pose`,
        () =>
          vclose(actual.root.position, expected.root.position, 0) &&
          identical(actual.root.rotation, expected.root.rotation) &&
          entity.effectors.every((effector) =>
            effector.chain.every((link) =>
              identical(actual.links[link]!, expected.links[link]!),
            ),
          ),
      );
    }
  }

  function identical(
    actual: IAutoMovieQuaternion,
    expected: IAutoMovieQuaternion,
  ): boolean {
    return vclose(actual, expected, 0) && nclose(actual.w, expected.w, 0);
  }
});

/**
 * A stock horse reads its support height and normal while placing its steps.
 *
 * Scenarios:
 *
 * 1. A planted hoof on a baked heightfield stays still and its up follows the
 *    field's analytic normal. Paired and split callbacks give the same poses in
 *    shuffled order and read support normals only during preparation.
 * 2. Beyond the field's footprint a missed plant uses the fallback height and the
 *    hoof's rest attitude turned to the trajectory heading.
 * 3. A downward normal is refused at the first affected hoof in either callback
 *    form.
 * 4. Over the field the hock still folds mid-swing, and the folded leg's sole
 *    stays where the unfolded leg puts it. Preparing the legs fits the body at
 *    their key times, reading the same heights in either callback form.
 *
 * @evidence contracts/development/testing.md#behavioral-verification The public legged SDK plans an actual horse using paired engine world hits. The entity reader supplies its hoof contact.
 * @evidence contracts/development/testing.md#independent-expectations The contact's height and up are checked against the height function and its analytic gradient.
 */
describe("legged terrain contacts", () => {
  test("a stock horse reads its support height and normal while placing its steps", () => {
    const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
    const entity = AutoMovieArchetypeQuadrupedEntity.of(horse);
    const reader = AutoMovieEngineEntity.prepare(entity);
    const heading: number = 20;
    const motion: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading },
        legs: [{ kind: "straight", length: 9 }],
        cruise: 1.5,
        startSpeed: 1.5,
        endSpeed: 1.5,
      });
    if (!motion.success) throw new Error(motion.errors[0]!.reason);
    const props = {
      table: AutoMovieArchetypeEquineGait.TABLE,
      body: { withers: horse.dimensions.withersHeight!, hip: 0.98, mass: 500 },
      entity,
      trajectory: motion.value,
    };
    const height = (x: number, z: number): number =>
      0.06 * x + 0.08 * z + 0.005 * x * z;
    const fieldEnd: number = 4.5;
    const surface: IAutoMovieWorldSurface = AutoMovieEngineWorld.heightfield({
      id: "terrain",
      polygon: [
        { x: -2, z: -2 },
        { x: 10, z: -2 },
        { x: 10, z: fieldEnd },
        { x: -2, z: fieldEnd },
      ],
      origin: { x: -2, z: -2 },
      spacing: { x: 2, z: 2 },
      columns: 7,
      rows: 8,
      height: ({ x, z }): number => height(x, z),
      walkable: true,
    });
    const surfaces: readonly IAutoMovieWorldSurface[] = [surface];
    const groundHeight = AutoMovieEngineWorld.prepareGroundHeight(surfaces);
    const groundSample = AutoMovieEngineWorld.prepareGroundSample(surfaces);
    const ground: IAutoMovieMotionGround = {
      height: (x: number, z: number): number => groundHeight({ x, z }) ?? 0,
    };
    let pairedReads: number = 0;
    let heightReads: number = 0;
    let normalReads: number = 0;
    let missedReads: number = 0;
    const terrain = leggedMove({
      ...props,
      ground: {
        height: (x: number, z: number): number => {
          ++heightReads;
          return ground.height(x, z);
        },
        normal: (): null => {
          ++normalReads;
          return null;
        },
        sample: (x: number, z: number): IAutoMovieWorldGroundSample => {
          ++pairedReads;
          const sample: IAutoMovieWorldGroundSample | null = groundSample({
            x,
            z,
          });
          if (sample === null) ++missedReads;
          return sample ?? { height: 0, normal: null };
        },
      },
    });
    if (!terrain.success) throw new Error(terrain.reason);
    const terrainPlan = terrain.plan;
    let splitHeights: number = 0;
    let splitNormals: number = 0;
    const split = leggedMove({
      ...props,
      ground: {
        height: (x: number, z: number): number => {
          ++splitHeights;
          return ground.height(x, z);
        },
        normal: (x: number, z: number): IAutoMovieVector3 | null => {
          ++splitNormals;
          return groundSample({ x, z })?.normal ?? null;
        },
      },
    });
    if (!split.success) throw new Error(split.reason);
    const heightOnly = leggedMove({ ...props, ground });
    if (!heightOnly.success) throw new Error(heightOnly.reason);
    const unavailable = leggedMove({
      ...props,
      ground: { ...ground, normal: (): null => null },
    });
    if (!unavailable.success) throw new Error(unavailable.reason);

    const plannedReads: number = pairedReads;
    const foldHeights: number = heightReads;
    equals(
      "each stance reads one paired world hit and no normal in preparation",
      [plannedReads, normalReads],
      [terrain.footfalls.stances.length, 0],
    );
    equals(
      "split callbacks read one height and normal per plant, and the paired form's key-time heights, during preparation",
      [splitHeights - plannedReads, splitNormals],
      [foldHeights, plannedReads],
    );
    const unfolded = leggedMove({
      ...props,
      entity: {
        ...entity,
        effectors: entity.effectors.map((effector) => {
          const plain = { ...effector };
          delete plain.swingFold;
          return plain;
        }),
      },
      ground,
    });
    if (!unfolded.success) throw new Error(unfolded.reason);
    const folding: IAutoMovieMotionLegged.IStance =
      terrain.footfalls.stances.find(
        (row: IAutoMovieMotionLegged.IStance): boolean =>
          row.effector === "leftHind" && row.count === 2,
      )!;
    const lifted: number = folding.end;
    const landed: number = terrain.footfalls.stances.find(
      (row: IAutoMovieMotionLegged.IStance): boolean =>
        row.effector === "leftHind" && row.count === 3,
    )!.start;
    const midswing: number = (lifted + landed) / 2;
    const foldedPose = heightOnly.plan.pose(midswing);
    const unfoldedPose = unfolded.plan.pose(midswing);
    predicate(
      "the hock folds over terrain with its sole unchanged",
      () =>
        foldHeights > 0 &&
        AutoMovieEngineQuaternion.angle(
          foldedPose.links.leftHindCannon!,
          unfoldedPose.links.leftHindCannon!,
        ) > 0.1 &&
        vclose(
          reader.pose(foldedPose).effectors.leftHind!.position,
          reader.pose(unfoldedPose).effectors.leftHind!.position,
          1e-9,
        ),
    );
    predicate(
      "the route both hits and misses the world surface",
      () => missedReads > 0 && missedReads < plannedReads,
    );
    equals(
      "terrain normals keep every stance",
      terrain.footfalls.stances,
      heightOnly.footfalls.stances,
    );
    equals(
      "terrain normals keep every motion instant",
      terrainPlan.instants,
      heightOnly.plan.instants,
    );

    const stance: IAutoMovieMotionLegged.IStance | undefined =
      terrain.footfalls.stances.find(
        (stance: IAutoMovieMotionLegged.IStance): boolean =>
          stance.effector === "leftFore" &&
          stance.start > 1 &&
          stance.end < Infinity,
      );
    if (stance === undefined) throw new Error("No moving left fore stance");
    const duration: number = stance.end - stance.start;
    const earlier: number = stance.start + duration / 4;
    const later: number = stance.end - duration / 4;
    function foreContact(seconds: number): IAutoMovieRigidTransform {
      return reader.pose(terrainPlan.pose(seconds)).effectors.leftFore!;
    }
    const early: IAutoMovieRigidTransform = foreContact(earlier);
    const late: IAutoMovieRigidTransform = foreContact(later);
    const tolerance: number = 10 * AutoMovieEngineMotionChain.REACH_TOLERANCE;
    predicate(
      "the planted hoof stays on the surface at one position",
      AutoMovieEngineVector3.distance(early.position, late.position) <=
        tolerance &&
        Math.abs(early.position.y - height(early.position.x, early.position.z)) <=
          tolerance,
    );
    for (const contact of [early, late]) {
      const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        contact.rotation,
        { x: 0, y: 1, z: 0 },
      );
      const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
        x: -0.06 - 0.005 * contact.position.z,
        y: 1,
        z: -0.08 - 0.005 * contact.position.x,
      });
      predicate(
        "the planted hoof's up follows the surface normal",
        AutoMovieEngineVector3.distance(up, normal) <= tolerance,
      );
    }
    equals(
      "the same contact survives a shuffled read",
      foreContact(earlier),
      early,
    );
    const missed: IAutoMovieMotionLegged.IStance | undefined =
      terrain.footfalls.stances.find(
        (row: IAutoMovieMotionLegged.IStance): boolean =>
          row.effector === "leftFore" &&
          row.start > 4 &&
          row.end < Infinity,
      );
    if (missed === undefined)
      throw new Error("No left fore stance past the field");
    const outside: number = missed.start + (missed.end - missed.start) / 4;
    const flat: IAutoMovieRigidTransform = foreContact(outside);
    const rest: IAutoMovieRigidTransform = reader.pose({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      links: {},
      travels: {},
    }).effectors.leftFore!;
    const headingRotation: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(heading);
    predicate(
      "a missed plant uses the fallback height and rest attitude at the heading",
      () =>
        flat.position.z > fieldEnd &&
        nclose(flat.position.y, 0, tolerance) &&
        qclose(
          flat.rotation,
          AutoMovieEngineQuaternion.multiply(
            headingRotation,
            rest.rotation,
          ),
          1e-12,
        ),
    );
    const seconds: number[] = [
      outside,
      later,
      earlier,
      stance.end + duration / 4,
    ];
    equals(
      "paired and split terrain lookups produce the same poses",
      seconds.map((second: number) => terrainPlan.pose(second)),
      seconds.map((second: number) => split.plan.pose(second)),
    );
    equals(
      "pose sampling reads no further support normals",
      [pairedReads, normalReads, splitNormals],
      [plannedReads, 0, plannedReads],
    );
    predicate(
      "both body fits continue reading scalar terrain heights at sample times",
      () => heightReads > 0 && splitHeights > plannedReads,
    );
    equals(
      "unknown normals keep height-only poses through a stride",
      seconds.map((second: number) => unavailable.plan.pose(second)),
      seconds.map((second: number) => heightOnly.plan.pose(second)),
    );
    const downward: IAutoMovieVector3 = { x: 0, y: -1, z: 0 };
    const invalid: readonly IAutoMovieMotionGround[] = [
      { height: () => 0, sample: () => ({ height: 0, normal: downward }) },
      { height: () => 0, normal: () => downward },
    ];
    for (const ground of invalid) {
      const refused = leggedMove({ ...props, ground });
      predicate(
        "the first hoof refuses a downward support normal during preparation",
        () =>
          !refused.success &&
          refused.axis === "ground.normal" &&
          refused.value === "leftFore",
      );
    }
  });
});
