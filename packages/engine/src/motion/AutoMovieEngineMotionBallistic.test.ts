import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieProjectile,
  IAutoMovieProjectileContinue,
  IAutoMovieProjectileFirstContact,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionBallistic,
  AutoMovieEngineMotionBallistic as Ballistic,
  AutoMovieEnginePhysicalProjectile,
} from "../index";

/** Observe the public preparation failure without reaching into its helpers. */
function rejects(flight: Ballistic.IFlight, message: string): boolean {
  try {
    Ballistic.prepare(flight);
    return false;
  } catch (error) {
    return error instanceof Error && error.message.includes(message);
  }
}

describe("AutoMovieEngineMotionBallistic.prepare", (): void => {
  /**
   * `AutoMovieEngineMotionBallistic` reads a ball's flight in closed form.
   *
   * Scenarios:
   *
   * 1. A ball of radius 0.12 m dropped from rest with its underside 1.8 m above
   *    a floor of restitution 0.767 (FIBA's 1,035-1,085 mm rebound band) meets
   *    it at sqrt(3.6 / g) and its underside rises again to 0.767^2 x 1.8 m.
   * 2. A centre falling from rest at 3.5 m crosses a hoop plane at 3.041 m,
   *    going down along its centre line, at sqrt(0.918 / g); a gate crossed
   *    upward or beside the ring is not scored.
   * 3. A point 0.05 m above a rim of radius 0.2286 m and section 0.008 m stands
   *    0.042 m off it.
   * 4. The least-speed launch over 10 m on the level under g = 9.81 is
   *    sqrt(98.1) m/s at 45 degrees, landing at the target after 10 / (v cos
   *    45).
   * 5. A coast at 2 m/s against k = 0.5 per metre after 1 s is at 1 m/s and
   *    ln 2 / 0.5 m along.
   * 6. A ball held 0.1 m along +X from a palm moving at 1 m/s along +X and
   *    turning at 2 rad/s about +Z leaves at (1, 0.2, 0) m/s.
   * 7. A fixed visual rotation survives a plane rebound and zero drag uses
   *    the same drop and rebound times.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads ballistic states and impact times from the public drop, gate and release operations.
   * @evidence contracts/development/testing.md#independent-expectations Uses the drop parabola, the specified restitution, the free coast solution and the rigid point velocity.
   * @evidence contracts/development/common.md#meaningful-documentation Names the dimensions, flight events and independently specified rotation.
   */
  test("`AutoMovieEngineMotionBallistic` reads a ball's flight in closed form", (): void => {
    const g: number = 9.80665;
    const gravity: IAutoMovieVector3 = { x: 0, y: -g, z: 0 };

    // 1.
    const drop: AutoMovieEngineMotionBallistic.IPrepared =
      AutoMovieEngineMotionBallistic.prepare({
        origin: { x: 0, y: 1.92, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
        gravity,
        radius: 0.12,
        end: 3,
        impacts: [
          {
            point: { x: 0, y: 0, z: 0 },
            normal: { x: 0, y: 1, z: 0 },
            restitution: 0.767,
          },
        ],
      });
    const touch: number = Math.sqrt(3.6 / g);
    const rebound: number = 0.767 * Math.sqrt(2 * g * 1.8);
    const peak: number = touch + rebound / g;
    assert.ok(drop.impacts.length >= 1 &&
        Math.abs(drop.impacts[0]!.time - touch) <= 1e-12 &&
        Math.abs(drop.at(peak).position.y - 0.12 - 0.767 ** 2 * 1.8) <= 1e-9, "the drop rebounds to e^2 of its height");

    // 2.
    const fall: number | null = AutoMovieEngineMotionBallistic.prepareGate(
      gravity,
      0.12,
      {
        centre: { x: 0, y: 3.041, z: 0 },
        normal: { x: 0, y: -1, z: 0 },
        radius: 0.2286,
      },
      2,
    )({ x: 0, y: 3.5, z: 0 }, { x: 0, y: 0, z: 0 });
    assert.ok(fall !== null &&
        Math.abs(fall - Math.sqrt(0.918 / g)) <= 1e-12 &&
        AutoMovieEngineMotionBallistic.prepareGate(
          gravity,
          0.12,
          {
            centre: { x: 0, y: 3.041, z: 0 },
            normal: { x: 0, y: 1, z: 0 },
            radius: 0.2286,
          },
          2,
        )({ x: 0, y: 3.5, z: 0 }, { x: 0, y: 0, z: 0 }) === null &&
        AutoMovieEngineMotionBallistic.prepareGate(
          gravity,
          0.12,
          {
            centre: { x: 0, y: 3.041, z: 0 },
            normal: { x: 0, y: -1, z: 0 },
            radius: 0.2286,
          },
          2,
        )({ x: 0.2, y: 3.5, z: 0 }, { x: 0, y: 0, z: 0 }) === null, "a ball falling through the hoop scores at its crossing");
    let originReads: number = 0;
    const opposite: number | null = AutoMovieEngineMotionBallistic.prepareGate(
      { x: 0, y: 0, z: 0 },
      0.12,
      {
        centre: { x: 0, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
        radius: 0.2286,
      },
      2,
    )(
      {
        get x(): number {
          ++originReads;
          return 0;
        },
        y: 1,
        z: 0,
      },
      { x: 0, y: -1, z: 0 },
    );
    assert.ok(opposite === null && originReads === 1, "the opposite crossing rejects before reading the position again");

    // 3.
    assert.ok(Math.abs(
        AutoMovieEngineMotionBallistic.prepareTorusDistance({
          centre: { x: 0, y: 0, z: 0 },
          axis: { x: 0, y: 1, z: 0 },
          major: 0.2286,
          minor: 0.008,
        })({ x: 0.2286, y: 0.05, z: 0 }) - 0.042,
      ) <= 1e-12, "a point above the rim stands off its section");

    // 4.
    const launch: AutoMovieEngineMotionBallistic.ILaunch | null =
      AutoMovieEngineMotionBallistic.prepareLeastSpeed({ x: 0, y: -9.81, z: 0 })(
        { x: 0, y: 0, z: 0 },
        { x: 10, y: 0, z: 0 },
      );
    const speed: number = Math.sqrt(98.1);
    assert.ok(launch !== null &&
        Math.abs(Math.hypot(launch.velocity.x, launch.velocity.y) - speed) <=
          1e-9 &&
        Math.abs(launch.velocity.x - launch.velocity.y) <= 1e-9 &&
        Math.abs(launch.time - 10 / (speed * Math.SQRT1_2)) <= 1e-9, "the least-speed launch on the level is at 45 degrees");

    // 5.
    const coast: AutoMovieEngineMotionBallistic.ICoast =
      AutoMovieEngineMotionBallistic.prepareDragCoast(2, 0.5)(1);
    assert.ok(Math.abs(coast.speed - 1) <= 1e-12 &&
        Math.abs(coast.distance - Math.log(2) / 0.5) <= 1e-12, "a drag coast halves its speed in a second here");

    // 6.
    const released: AutoMovieEngineMotionBallistic.IState =
      AutoMovieEngineMotionBallistic.release(
        { x: 0, y: 1, z: 0 },
        { x: 1, y: 0, z: 0 },
        { x: 0, y: 0, z: 2 },
        { x: 0.1, y: 0, z: 0 },
      );
    assert.ok(Math.abs(released.velocity.x - 1) <= 1e-12 &&
        Math.abs(released.velocity.y - 0.2) <= 1e-12 &&
        released.velocity.z === 0 &&
        Math.abs(released.position.x - 0.1) <= 1e-12, "a held ball leaves at the palm's rate plus its turn");

    // 7.
    const fixed: IAutoMovieQuaternion = { x: 0, y: 1, z: 0, w: 0 };
    const painted = AutoMovieEngineMotionBallistic.prepare({
      origin: { x: 0, y: 1.92, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      gravity,
      radius: 0.12,
      end: 3,
      drag: { coefficient: 0, area: 1, mass: 1 },
      attitude: { kind: "fixed", rotation: fixed },
      impacts: [
        {
          point: { x: 0, y: 0, z: 0 },
          normal: { x: 0, y: 1, z: 0 },
          restitution: 0.767,
        },
      ],
    });
    fixed.y = 0;
    painted.at(touch).rotation!.y = 0;
    assert.ok(Math.abs(painted.impacts[0]!.time - touch) <= 1e-12 &&
        Math.abs(painted.at(peak).position.y - drop.at(peak).position.y) <= 1e-12 &&
        qclose(painted.at(peak).rotation!, { x: 0, y: 1, z: 0, w: 0 }, 1e-12), "painted ball keeps its authored frame through the rebound");
  });

  /**
   * A free sports ball with still-air drag reads its prepared flight by time.
   *
   * Scenarios:
   *
   * 1. With k = 1/2 and no gravity, a ball coasts from 2 m/s. Read its end
   *    before the middle, repeat the middle and check both boundary holds.
   * 2. Passive spin halves in 0.5 s and the fixed visual rotation is retained.
   * 3. A ball launched downward at its 2 m/s terminal speed falls at that rate.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Prepares two free ball flights through the public ballistic entry and reads translation, rates and attitude directly.
   * @evidence contracts/development/testing.md#independent-expectations The coast has displacement 2 log(1 + t) and speed 2 / (1 + t). With gravity 2 m/s² the terminal drop balances drag exactly.
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the drag factor, elapsed time and independent motion oracles.
   */
  test("a free sports ball with still-air drag reads its prepared flight by time", (): void => {
    const origin: IAutoMovieVector3 = { x: 1, y: 3, z: 0 };
    const still: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const rotation: IAutoMovieQuaternion = { x: 0, y: 0, z: 1, w: 0 };
    const drag: IAutoMovieProjectile.IDrag = {
      coefficient: 1,
      area: 1,
      mass: 1,
      density: 1,
    };
    const coast: AutoMovieEngineMotionBallistic.IPrepared =
      AutoMovieEngineMotionBallistic.prepare({
        origin,
        velocity: { x: 2, y: 0, z: 0 },
        gravity: still,
        radius: 0.1,
        start: 3,
        end: 4,
        drag,
        spin: {
          angular: { x: 0, y: 0, z: 4 },
          gyration: 2 / 5,
          mass: 1,
          magnus: 0,
          halflife: 0.5,
        },
        attitude: { kind: "fixed", rotation },
      });
    assert.ok(coast.impacts.length === 0, "the free leg has no impacts");
    for (const second of [4, 3.5, 2, 5, 3.5]) {
      const elapsed: number = Math.min(1, Math.max(0, second - 3));
      const state: AutoMovieEngineMotionBallistic.IState = coast.at(second);
      assert.ok(vclose(state.position, { x: 1 + 2 * Math.log1p(elapsed), y: 3, z: 0 }, 1e-4) &&
          vclose(state.velocity, { x: 2 / (1 + elapsed), y: 0, z: 0 }, 1e-4) &&
          state.angular !== undefined &&
          vclose(state.angular, { x: 0, y: 0, z: 4 * 2 ** (-2 * elapsed) }, 1e-12) &&
          state.rotation !== undefined &&
          qclose(state.rotation, rotation, 1e-12), `coast state at ${second} seconds`);
    }

    const drop: AutoMovieEngineMotionBallistic.IPrepared =
      AutoMovieEngineMotionBallistic.prepare({
        origin,
        velocity: { x: 0, y: -2, z: 0 },
        gravity: { x: 0, y: -2, z: 0 },
        radius: 0.1,
        end: 0.5,
        drag,
      });
    const fallen: AutoMovieEngineMotionBallistic.IState = drop.at(0.5);
    assert.ok(vclose(fallen.position, { x: 1, y: 2, z: 0 }, 1e-12) &&
        vclose(fallen.velocity, { x: 0, y: -2, z: 0 }, 1e-12), "gravity and drag balance at terminal speed");
  });

  /**
   * Ballistic preparation reports missing scene bindings and drag producers.
   *
   * Scenarios:
   *
   * 1. A zero launch speed is refused before a target binding is needed. A
   *    positive speed is refused for missing binding before reading the target.
   * 2. Round shapes, collider callbacks, hits and continuation segments lack
   *    the scene provenance needed for touch, contact and rebound.
   * 3. Drag outside the supported radius, environment, attitude or elapsed
   *    span fails during preparation.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public preparation entries with minimal in-memory data and checks the returned refusal or exception type.
   * @evidence contracts/development/testing.md#independent-expectations Plain geometry and hit records carry no scene provenance. The callbacks throw if evaluated. Each drag case changes only the unsupported input.
   * @evidence contracts/development/common.md#meaningful-documentation Names the data or producer required at each boundary.
   */
  test("ballistic preparation reports missing scene bindings and drag producers", (): void => {
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const projectile: IAutoMovieProjectile = {
      origin: zero,
      velocity: { x: 2, y: 0, z: 0 },
      gravity: zero,
    };
    function unread(): never {
      throw new Error("A refused request read unbound scene data.");
    }

    for (const speed of [0, 2]) {
      const result: ReturnType<typeof AutoMovieEngineMotionBallistic.aim> =
        AutoMovieEngineMotionBallistic.aim({
          origin: zero,
          gravity: zero,
          target: unread,
          speed,
        });
      const axis: "speed" | "target" = speed === 0 ? "speed" : "target";
      assert.ok(!result.success && result.errors[0]!.cause === axis && result.errors[0]!.axis === axis, `typed ${axis} refusal`);
    }

    const pose: IAutoMovieRigidTransform = {
      position: zero,
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const collider: IAutoMovieProjectileFirstContact.ICollider = {
      id: "round-prop",
      nearest: unread,
    };
    assert.throws(
      () =>
        AutoMovieEngineMotionBallistic.touch({
          ...projectile,
          radius: 0.1,
          shape: {
            kind: "sphere",
            id: collider.id,
            material: "rubber",
            transform: pose,
            radius: 0.1,
          },
          pose,
          span: 1,
        }),
      { name: "TypeError", message: /scene-bound prop collider/ },
    );
    assert.throws(
      () =>
        AutoMovieEngineMotionBallistic.contact(
          projectile,
          [collider],
          { start: 0, end: 1 },
          { radius: 0.1, thickness: 0.1 },
        ),
      { name: "TypeError", message: /scene-bound prop flight/ },
    );
    assert.throws(
      () =>
        AutoMovieEngineMotionBallistic.rebound(
          projectile,
          { time: 0, point: zero, normal: up, collider: collider.id },
          { kind: "bounce", restitution: 0.8, friction: 0 },
        ),
      { name: "TypeError", message: /scene-bound contact witness/ },
    );
    assert.throws(
      () =>
        AutoMovieEngineMotionBallistic.prepareReboundAt({
          kind: "rest",
          start: 0,
          position: zero,
        }),
      { name: "TypeError", message: /scene-bound continuation/ },
    );

    const drag: IAutoMovieProjectile.IDrag = {
      coefficient: 1,
      area: 1,
      density: 1,
      mass: 1,
    };
    const flight: AutoMovieEngineMotionBallistic.IFlight = {
      ...projectile,
      drag,
      radius: 0.1,
      end: 0.5,
    };
    assert.throws(
      () => AutoMovieEngineMotionBallistic.prepare({ ...flight, radius: 0 }),
      { name: "RangeError", message: /positive radius/ },
    );
    assert.throws(
      () =>
        AutoMovieEngineMotionBallistic.prepare({
          ...flight,
          impacts: [{ point: zero, normal: up, restitution: 0.8 }],
        }),
      { name: "RangeError", message: /prepared plane impacts/ },
    );
    assert.throws(
      () =>
        AutoMovieEngineMotionBallistic.prepare({
          ...flight,
          drag: { ...drag, wind: unread },
        }),
      { name: "RangeError", message: /still air/ },
    );
    assert.throws(
      () =>
        AutoMovieEngineMotionBallistic.prepare({
          ...flight,
          spin: { angular: up, gyration: 2 / 5, mass: 1 },
        }),
      { name: "RangeError", message: /Magnus lift/ },
    );
    assert.throws(
      () =>
        AutoMovieEngineMotionBallistic.prepare({
          ...flight,
          attitude: { kind: "spin", axis: up, rate: 10 },
        }),
      { name: "RangeError", message: /fixed visual attitude/ },
    );
    assert.throws(
      () => AutoMovieEngineMotionBallistic.prepare({ ...flight, end: 1e6 }),
      { name: "RangeError", message: /prepared interval/ },
    );
  });

  /**
   * Automatic plane and explicit contact continuations give the same rebound.
   *
   * Scenarios:
   * 1. A spinning ball on a smooth plane keeps its tangential speed and spin.
   * 2. A sliding rebound takes the full available Coulomb impulse.
   * 3. A gripping rebound takes only the impulse needed to stop sliding.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the three friction regimes and compares both public rebound paths.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the outgoing states from prepared plane flight and explicit projectile continuation.
   * @evidence contracts/development/testing.md#independent-expectations The ball arrives with 2 m/s of slip and 3 m/s of normal velocity change. The prescribed tangential impulses per mass are zero, 0.3 and 4/7 m/s.
   */
  test("automatic plane and explicit contact continuations give the same rebound", (): void => {
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const angular: IAutoMovieVector3 = { x: 0, y: 0, z: -4 };
    const radius: number = 0.25;
    const gyration: number = 2 / 5;
    const restitution: number = 0.5;
    const time: number = 0.25;
    const projectile: IAutoMovieProjectile = {
      origin: { x: 0, y: 0.75, z: 0 },
      velocity: { x: 3, y: -2, z: 0 },
      gravity: zero,
    };
    for (const [friction, impulse] of [
      [0, 0],
      [0.1, 0.3],
      [1, 4 / 7],
    ] as const) {
      const automatic: AutoMovieEngineMotionBallistic.IPrepared =
        AutoMovieEngineMotionBallistic.prepare({
          ...projectile,
          radius,
          end: 0.5,
          impacts: [{ point: zero, normal: up, restitution, friction }],
          spin: { angular, gyration, mass: 1, magnus: 0 },
        });
      const continuation: IAutoMovieProjectileContinue.ISegment =
        AutoMovieEnginePhysicalProjectile.prepareContinueFlight(projectile, {
          kind: "bounce",
          restitution,
          friction,
          ball: { radius, gyration, spin: angular },
        })({ time, point: { x: 0.75, y: 0, z: 0 }, normal: up, collider: "floor" });
      const atImpact: AutoMovieEngineMotionBallistic.IState = automatic.at(time);
      const velocity: IAutoMovieVector3 = { x: 3 - impulse, y: 1, z: 0 };
      const spin: IAutoMovieVector3 = { x: 0, y: 0, z: -4 - 10 * impulse };
      assert.ok(automatic.impacts.length === 1 &&
          nclose(automatic.impacts[0]!.time, time, 1e-12) &&
          atImpact.angular !== undefined &&
          vclose(atImpact.velocity, velocity, 1e-12) &&
          vclose(atImpact.angular, spin, 1e-12) &&
          continuation.kind === "flight" &&
          continuation.spin !== undefined &&
          vclose(continuation.projectile.velocity, velocity, 1e-12) &&
          vclose(continuation.spin, spin, 1e-12), `both rebound paths resolve friction ${friction}`);
    }
  });

  /**
   * An authored sports ball retains the gravity-only arc at zero spin and
   * samples still-air Magnus flight and plane impulses in any order.
   *
   * Scenarios:
   * 1. A smooth court drop has the same analytic rebound with and without
   *    a zero spin record.
   * 2. Topspin and backspin give mirrored circles in a gravity-free flight,
   *    and sidespin curls the same launch horizontally.
   * 3. With a half-life, the ball turns through the integrated angular speed.
   * 4. A curved leg hits the nearer plane and rejoins at its outgoing rate.
   * 5. A rough court caps the impulse at the Coulomb limit or at zero slip,
   *    and can add spin and lift to an initially nonspinning ball.
   * 6. Invalid spin inputs, coupled drag and lift and an unsupported attitude
   *    throw during preparation.
   */
  test("an authored sports ball retains the gravity-only arc at zero spin and samples still-air Magnus flight and plane impulses in any order", (): void => {
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const floor: Ballistic.IImpactPlane = {
      point: zero,
      normal: { x: 0, y: 2, z: 0 },
      restitution: 0.5,
    };
    const ball: Ballistic.IFlight = {
      origin: { x: 0, y: 2, z: 0 },
      velocity: { x: 8, y: 0, z: 0 },
      gravity: zero,
      radius: 0.11,
      end: 1,
    };
    const spin: Ballistic.ISpin = {
      angular: { x: 0, y: 0, z: 36 },
      mass: 0.43,
      gyration: 0.4,
      magnus: 2,
    };

    const drop: Ballistic.IFlight = {
      ...ball,
      origin: { x: 0, y: 0.625, z: 0 },
      velocity: { x: 4, y: -2, z: 0 },
      radius: 0.125,
      impacts: [floor],
    };
    const falling: Ballistic.IFlight = {
      ...drop,
      gravity: { x: 0, y: -8, z: 0 },
      end: 0.45,
    };
    const firstTouch: number = (Math.sqrt(3) - 1) / 4;
    const peak: number = firstTouch + Math.sqrt(3) / 8;
    const smooth: Ballistic.IPrepared = Ballistic.prepare(falling);
    const stationarySpin: Ballistic.IPrepared = Ballistic.prepare({
      ...falling,
      spin: { ...spin, angular: zero },
    });
    assert.ok(stationarySpin.impacts.length === 1 &&
        smooth.impacts.length === 1 &&
        nclose(stationarySpin.impacts[0]!.time, firstTouch, 1e-12) &&
        nclose(smooth.impacts[0]!.time, firstTouch, 1e-12) &&
        nclose(stationarySpin.at(peak).position.y, 0.3125, 1e-12) &&
        [peak, 0, 0.45, firstTouch, 0.125].every((t: number): boolean => {
          const sample: Ballistic.IState = stationarySpin.at(t);
          const legacy: Ballistic.IState = smooth.at(t);
          return vclose(sample.position, legacy.position, 1e-12) &&
            vclose(sample.velocity, legacy.velocity, 1e-12) &&
            vclose(sample.angular!, zero, 1e-12) && legacy.angular === undefined;
        }), "zero spin preserves the smooth court's translation and impact");

    const omega: number = (2 * 1.225 * (4 * Math.PI / 3) * 0.11 ** 3 * 36) / 0.43;
    const backspin: Ballistic.IPrepared = Ballistic.prepare({
      ...ball,
      spin,
      start: 2,
      end: 3,
    });
    const topspin: Ballistic.IPrepared = Ballistic.prepare({
      ...ball,
      spin: { ...spin, angular: { x: 0, y: 0, z: -36 } },
      start: 2,
      end: 3,
    });
    const sidespin: Ballistic.IPrepared = Ballistic.prepare({
      ...ball,
      spin: { ...spin, angular: { x: 0, y: 36, z: 0 } },
      start: 2,
      end: 3,
    });
    assert.ok([3, 2.125, 2.73, 2, 2.43, 2.125, 3.5, 1].every((t: number): boolean => {
        const phase: number = omega * Math.min(1, Math.max(t - 2, 0));
        const x: number = 8 * Math.sin(phase) / omega;
        const height: number = 8 * (1 - Math.cos(phase)) / omega;
        const vx: number = 8 * Math.cos(phase);
        const vy: number = 8 * Math.sin(phase);
        const up: Ballistic.IState = backspin.at(t);
        const down: Ballistic.IState = topspin.at(t);
        const side: Ballistic.IState = sidespin.at(t);
        return vclose(up.position, { x, y: 2 + height, z: 0 }, 2e-7) &&
          vclose(down.position, { x, y: 2 - height, z: 0 }, 2e-7) &&
          vclose(side.position, { x, y: 2, z: -height }, 2e-7) &&
          vclose(up.velocity, { x: vx, y: vy, z: 0 }, 2e-6) &&
          vclose(down.velocity, { x: vx, y: -vy, z: 0 }, 2e-6) &&
          vclose(up.angular!, spin.angular, 1e-12);
      }), "the MuJoCo sphere law turns opposite spins into mirrored circular arcs");

    const halflife: number = 0.25;
    const fading: Ballistic.IPrepared = Ballistic.prepare({
      ...ball,
      spin: { ...spin, halflife, density: 0.6125 },
    });
    assert.ok([0.9, 0.25, 0, 0.487, 0.75].every((t: number): boolean => {
        const share: number = 2 ** (-t / halflife);
        const phase: number = (omega / 2) * (halflife / Math.LN2) * (1 - share);
        const sample: Ballistic.IState = fading.at(t);
        return (
          vclose(
            sample.velocity,
            { x: 8 * Math.cos(phase), y: 8 * Math.sin(phase), z: 0 },
            2e-6,
          ) && nclose(sample.angular!.z, 36 * share, 1e-12)
        );
      }), "half-density and spin decay give the integrated velocity heading");

    const touch: number = 0.203;
    const angle: number = omega * touch;
    const height: number = 2 - 8 * (1 - Math.cos(angle)) / omega;
    const curved: Ballistic.IPrepared = Ballistic.prepare({
      ...ball,
      end: 0.4,
      spin: { ...spin, angular: { x: 0, y: 0, z: -36 } },
      impacts: [
        floor,
        { ...floor, point: { x: 0, y: height - ball.radius, z: 0 } },
      ],
    });
    const impact: Ballistic.IImpact | undefined = curved.impacts[0];
    if (impact === undefined) throw new Error("The curved ball missed the plane.");
    const outgoing: Ballistic.IState = curved.at(impact.time);
    assert.ok(curved.impacts.length === 1 && impact.plane === 1 &&
        nclose(impact.time, touch, 5e-8) &&
        nclose(outgoing.position.y, height, 2e-7) &&
        vclose(outgoing.velocity, { x: 8 * Math.cos(angle), y: 4 * Math.sin(angle), z: 0 }, 2e-6) &&
        nclose(outgoing.angular!.z, -36, 1e-12) &&
        curved.at(impact.time - 1e-4).velocity.y < 0 &&
        curved.at(impact.time + 1e-4).position.y > outgoing.position.y, "a curved approach chooses the earlier plane and reads the outgoing key");

    const noLift: Ballistic.ISpin = {
      ...spin,
      magnus: 0,
      angular: { x: 0, y: 0, z: -8 },
    };
    const sliding: Ballistic.IPrepared = Ballistic.prepare({
      ...drop,
      spin: noLift,
      impacts: [{ ...floor, friction: 0.1 }],
    });
    const gripping: Ballistic.IPrepared = Ballistic.prepare({
      ...drop,
      spin: noLift,
      impacts: [{ ...floor, friction: 1 }],
    });
    const generated: Ballistic.IPrepared = Ballistic.prepare({
      ...drop,
      spin: { ...spin, angular: zero },
      impacts: [{ ...floor, friction: 0.1 }],
    });
    const slide: Ballistic.IState = sliding.at(0.25);
    const grip: Ballistic.IState = gripping.at(0.25);
    const gain: Ballistic.IState = generated.at(0.25);
    const gainedPhase: number = omega * (0.125 / 0.11) ** 3 * (6 / 36) * 0.25;
    assert.ok(vclose(slide.velocity, { x: 3.7, y: 1, z: 0 }, 1e-12) &&
        nclose(slide.angular!.z, -14, 1e-12) &&
        nclose(grip.velocity.x, 4 - 6 / 7, 1e-12) &&
        nclose(grip.velocity.x + 0.125 * grip.angular!.z, 0, 1e-12) &&
        nclose(gain.angular!.z, -6, 1e-12) &&
        nclose(
          generated.at(0.5).velocity.y,
          Math.cos(gainedPhase) - 3.7 * Math.sin(gainedPhase),
          2e-6,
        ) &&
        nclose(sliding.at(0.5).position.x, 1 + 3.7 * 0.25, 1e-12), "the court impulse obeys its friction limit and stops before reversing slip");

    assert.ok(rejects({ ...ball, spin: { ...spin, halflife: 0 } }, "half-life") &&
        rejects({ ...ball, spin: { ...spin, mass: 0 } }, "mass") &&
        rejects({ ...drop, spin, impacts: [{ ...floor, friction: -1 }] }, "friction") &&
        rejects(
          { ...ball, spin, drag: { coefficient: 1, area: 0.02, mass: 0.43 } },
          "requires Magnus lift disabled",
        ) &&
        rejects(
          { ...ball, spin, attitude: { kind: "velocity" } },
          "requires fixed visual attitude",
        ), "bad half-life, mass, and unsupported flight modes fail at preparation");
  });
});

describe("AutoMovieEngineMotionBallistic.prepareFlight", (): void => {
  /**
   * A placed ballistic leg advances in physical seconds.
   *
   * Scenarios:
   *
   * 1. Release at action second 3 places at film second 11. The film scope
   *    ends at 12, and a half-second of flight uses unchanged gravity.
   * 2. A 180-degree-per-second roll about body +Z gives a half-time quarter
   *    turn. A launch rotated 90 degrees about X takes the axis to world -Y.
   * 3. Exact endpoints retain rates. Outside reads hold with zero rates.
   * 4. A zero-duration fixed leg keeps the launch pose. The typed refusals
   *    distinguish a release outside scope, an invalid extent, unsupported
   *    attitude, positive drag and placement below clock resolution.
   *
   * @evidence contracts/development/testing.md#independent-expectations The expected positions and rates follow from four metres per second along X, five along Y and ten metres per second squared downward. Quaternion components follow from two right-angle axis rotations.
   */
  test("a placed ballistic leg advances in physical seconds", (): void => {
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const eps: number = 1e-12;
    const projectile: IAutoMovieProjectile = {
      origin: { x: 1, y: 2, z: 3 },
      velocity: { x: 4, y: 5, z: 6 },
      gravity: { x: 0, y: -10, z: 0 },
      attitude: {
        kind: "spin",
        axis: { x: 0, y: 0, z: 2 },
        rate: 180,
        rotation: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      },
    };
    const input: AutoMovieEngineMotionBallistic.IFlightLegInput = {
      projectile,
      radius: 0.125,
      scope: { start: 2, end: 3.5 },
      time: 3,
      placement: { offset: 5, scale: 2 },
      end: Infinity,
    };
    const prepared = AutoMovieEngineMotionBallistic.prepareFlight(input);
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    const { placement, interval, at }: AutoMovieEngineMotionBallistic.IFlightLeg =
      prepared.value;
    assert.ok(
      nclose(placement.offset, 11, eps) &&
        nclose(placement.scale, 1, eps) &&
        nclose(interval.start, 0, eps) &&
        nclose(interval.end, 1, eps),
      "physical clock and clipped scope",
    );
    const terminal: AutoMovieEngineMotionBallistic.IFlightLegState = at(1);
    const half: AutoMovieEngineMotionBallistic.IFlightLegState = at(0.5);
    assert.ok(vclose(half.position, { x: 3, y: 3.25, z: 6 }, eps) &&
        vclose(half.velocity, { x: 4, y: 0, z: 6 }, eps) &&
        vclose(half.angularVelocity!, { x: 0, y: -Math.PI, z: 0 }, eps) &&
        qclose(half.rotation!, { x: 0.5, y: -0.5, z: 0.5, w: 0.5 }, eps), "half-second position, velocity and fixed-axis spin");

    const pre: AutoMovieEngineMotionBallistic.IFlightLegState = at(-Infinity);
    const post: AutoMovieEngineMotionBallistic.IFlightLegState = at(Infinity);
    assert.ok(vclose(at(0).velocity, projectile.velocity, eps) &&
        vclose(terminal.position, { x: 5, y: 2, z: 9 }, eps) &&
        vclose(terminal.velocity, { x: 4, y: -5, z: 6 }, eps) &&
        vclose(pre.position, projectile.origin, eps) &&
        vclose(post.position, terminal.position, eps) &&
        vclose(pre.velocity, zero, eps) &&
        vclose(post.velocity, zero, eps) &&
        vclose(pre.angularVelocity!, zero, eps) &&
        vclose(post.angularVelocity!, zero, eps), "exact endpoints and outside holds");
    projectile.origin.x = 100;
    half.position.y = 100;
    assert.ok(vclose(at(0.5).position, { x: 3, y: 3.25, z: 6 }, eps) &&
        vclose(at(0).position, { x: 1, y: 2, z: 3 }, eps), "shuffled reads return fresh values from the bound launch");

    const fixed = AutoMovieEngineMotionBallistic.prepareFlight({
      ...input,
      time: input.scope.end,
      projectile: { ...projectile, attitude: { kind: "fixed" } },
    });
    assert.ok(fixed.success &&
        fixed.value.interval.end === 0 &&
        qclose(fixed.value.at(0).rotation!, { x: 0, y: 0, z: 0, w: 1 }, eps) &&
        vclose(fixed.value.at(0).velocity, projectile.velocity, eps) &&
        vclose(fixed.value.at(Infinity).velocity, zero, eps), "zero-duration fixed leg retains rates at its one physical instant");

    function refusal(
      input: AutoMovieEngineMotionBallistic.IFlightLegInput,
    ): string {
      const result = AutoMovieEngineMotionBallistic.prepareFlight(input);
      return result.success ? "prepared" : result.errors[0]!.cause;
    }
    assert.deepEqual([
        refusal({ ...input, time: 1 }),
        refusal({ ...input, radius: -1 }),
        refusal({
          ...input,
          projectile: { ...projectile, attitude: { kind: "velocity" } },
        }),
        refusal({
          ...input,
          projectile: {
            ...projectile,
            drag: { coefficient: 1, mass: 1, area: 1 },
          },
        }),
        refusal({ ...input, placement: { offset: 2 ** 56, scale: 2 } }),
      ], ["span", "extent", "attitude", "drag", "resolution"], "preparation refusals identify their conditions");
  });
});
