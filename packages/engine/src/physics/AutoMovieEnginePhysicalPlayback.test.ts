import { requirePhysicalSimulationFixture } from "../internal/test/engine/requirePhysicalSimulationFixture";
import { requirePhysicalPlaybackFixture as archiveValue } from "../internal/test/engine/requirePhysicalPlaybackFixture";
import { nclose, qclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalPlayback,
  IAutoMoviePhysicalProfile as P,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSegmentState,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePhysicalSupportWrench,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEnginePhysicalPlayback,
  AutoMovieEnginePhysicalPlayback as Playback,
  AutoMovieEnginePhysicalRotationVector,
  AutoMovieEnginePhysicalSimulation as Simulation,
  AutoMovieEnginePhysics,
  AutoMovieEnginePhysicsCache,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  AutoMovieEngineXpbdBody,
  AutoMovieEngineXpbdWorld,
} from "../index";
import { PhysicalFixtures } from "../internal/test/engine/PhysicalFixtures";
import { physicalMovingPair } from "../internal/test/engine/physicalMovingPair";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";

/**
 * A one-body, one-segment archive header with no contacts and initial dynamic
 * ownership.
 */
function header(): IAutoMoviePhysicalPlayback.IHeader {
  return {
    format: 3,
    protocol: "unit",
    identity: "unit",
    end: 1,
    rate: 120,
    segments: [{ body: "body", bone: "root" }],
    contacts: [],
    recovery: {},
    ownership: [{ body: "body", bone: "root", time: 0, kind: "dynamic" }],
    supportWrenches: [],
    impulses: [],
    held: [],
  };
}

/** A vertical force and yaw-moment prediction with its exact residual. */
function wrench(
  seconds: number,
  pointCount: number,
  requested: IWrenchComponents,
  allocated: IWrenchComponents,
): IAutoMoviePhysicalSupportWrench {
  function of(
    value: IWrenchComponents,
  ): IAutoMoviePhysicalSupportWrench["requested"] {
    return {
      force: { x: 0, y: value.force, z: 0 },
      torque: { x: 0, y: value.torque, z: 0 },
    };
  }
  return {
    body: "body",
    time: seconds,
    origin: { x: 0, y: 1, z: 0 },
    requested: of(requested),
    allocated: of(allocated),
    residual: of({ force: requested.force - allocated.force, torque: requested.torque - allocated.torque }),
    pointCount,
  };
}

interface IWrenchComponents {
  force: number;
  torque: number;
}

interface IWrenchVerdict {
  label: string;
  supportWrenches: IAutoMoviePhysicalSupportWrench[];
  expected: string | null;
}


/**
 * The same prediction with its vertical force residual moved by `delta`
 * newtons.
 */
function nudge(
  entry: IAutoMoviePhysicalSupportWrench,
  delta: number,
): IAutoMoviePhysicalSupportWrench {
  const copy: IAutoMoviePhysicalSupportWrench = structuredClone(entry);
  copy.residual.force.y += delta;
  return copy;
}

/** Gravity, metres per second squared. */
const G: IAutoMovieVector3 = { x: 0, y: -9.81, z: 0 };

/** The ball's two constant spins, radians per second, world frame. */
const W1: IAutoMovieVector3 = { x: 0, y: 0, z: 9 };

const W2: IAutoMovieVector3 = { x: 7, y: 2, z: 0 };

/** The ball's exact state at film seconds. */
function truth(t: number): IAutoMoviePhysicalSegmentState {
  const first: IAutoMovieQuaternion = AutoMovieEnginePhysicalRotationVector.exp(
    AutoMovieEngineVector3.scale(W1, t),
  );
  const second: IAutoMovieQuaternion =
    AutoMovieEnginePhysicalRotationVector.exp(
      AutoMovieEngineVector3.scale(W2, t),
    );
  return {
    position: {
      x: 0.4 * t,
      y: 1 + 3 * t + 0.5 * G.y * t * t,
      z: -0.2 * t,
    },
    rotation: AutoMovieEngineQuaternion.multiply(
      first,
      AutoMovieEngineQuaternion.multiply(second, Q0),
    ),
    velocity: { x: 0.4, y: 3 + G.y * t, z: -0.2 },
    // d/dt [exp(w1 t) exp(w2 t)] q0 has world angular velocity
    // w1 + R(exp(w1 t)) w2.
    angularVelocity: AutoMovieEngineVector3.add(
      W1,
      AutoMovieEngineQuaternion.rotateVector(first, W2),
    ),
  };
}

/** The ball's starting attitude. */
const Q0: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
  x: 1,
  y: 0,
  z: 0,
})(20);

/** The midpoint of the chord: linear position and shortest-arc rotation. */
function midpoint(
  a: IAutoMoviePhysicalSegmentState,
  b: IAutoMoviePhysicalSegmentState,
): IAutoMoviePhysicalSegmentState {
  return {
    position: AutoMovieEngineVector3.add(
      a.position,
      AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(b.position, a.position),
        0.5,
      ),
    ),
    rotation: AutoMovieEngineQuaternion.prepareSlerp(a.rotation, b.rotation)(
      0.5,
    ),
    velocity: a.velocity,
    angularVelocity: a.angularVelocity,
  };
}

/** A solver receipt of the ball's root on the floor over film seconds. */
function receipt(
  start: number,
  end: number,
): AutoMovieEnginePhysicsCache["contacts"][number] {
  return {
    id: "contact:ball-floor",
    source: "solver",
    start,
    end,
    a: { body: "ball", bone: "root", shape: "surface", material: "solid" },
    b: { body: "floor", bone: "floor", shape: "floor", material: "floor" },
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    impulse: 0,
    separation: 0,
    compression: 0,
    samples: [],
  };
}

/** The distance between two points. */
function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(a, b));
}

/** The angle between two rotations, radians. */
function angle(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
  return AutoMovieEngineQuaternion.angle(a, b);
}

/**
 * How far the fitted authored root may stand from its target, metres: the fit
 * reaches its authored pose to ten micrometres over the interval.
 */
const AUTHORED_PLACE: number = 1e-5;

/**
 * How far the fitted authored root's rate may stand from the authored 0.4 m/s:
 * ten times the place error over the 1/120 s interval, rounded to 1e-4 m/s.
 */
const AUTHORED_RATE: number = 1e-4;

/** How far the return's entry velocity may jump, m/s. */
const LINEAR_JUMP: number = 0.05;

/** How far the return's entry angular velocity may jump, rad/s. */
const ANGULAR_JUMP: number = 0.1;

/** How far the solver's centre-of-mass velocity may stand from transport, m/s. */
const COM_RATE: number = 0.005;

/** How far the solver's angular velocity may stand from transport, rad/s. */
const TURN_RATE: number = 0.01;

/** How far an authority time may stand off the native tick grid, ticks. */
const GRID: number = 1e-10;

/** Equal-mass bodies have a 0.3 m horizontal separation and one limited hinge. */
function pair(duration: number): IAutoMoviePhysicalSimulationInput.IBody {
  const prototype: IAutoMoviePhysicalSegment =
    PhysicalFixtures.sphere().segments[0]!;
  const root: IAutoMoviePhysicalSegment = {
    ...structuredClone(prototype),
    bone: "root",
    neutral: {
      position: { x: 0, y: 2, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
  const child: IAutoMoviePhysicalSegment = {
    ...structuredClone(prototype),
    bone: "child",
    neutral: {
      position: { x: 0.3, y: 2, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
  const profile: P = {
    id: "native-pair",
    mass: 2,
    centerOfMass: { x: 0.15, y: 2, z: 0 },
    provenance:
      "Two uniform one-kilogram spheres, each radius0.1m, joined at their midpoint.",
    segments: [root, child],
    materials: PhysicalFixtures.sphere().materials,
    joints: [
      {
        id: "hinge",
        parent: "root",
        child: "child",
        parentFrame: {
          position: { x: 0.15, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        childFrame: {
          position: { x: -0.15, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        axes: [
          {
            axis: "z",
            channel: "hinge.angle",
            minimum: -1,
            maximum: 1,
            stiffness: 10,
            damping: 1,
            maximumTorque: 20,
          },
        ],
      },
    ],
  };
  const body: IAutoMoviePhysicalSimulationInput.IBody = PhysicalFixtures.body(
    "pair",
    profile,
    duration,
  );
  for (const target of body.targets) target.strength = 1;
  return body;
}

describe("AutoMovieEnginePhysicalPlayback.admitMetadata", (): void => {
  /**
   * Replayed virtual support predictions keep requested minus allocated equal to
   * their residual. Archived and live contact readers share causal time checks.
   *
   * Scenarios:
   *
   * 1. An unsupported prediction, full residual and zero allocation, is admitted.
   * 2. A partial allocation whose residual is the exact difference is admitted, also
   *    at the 64-ulp rounding bound.
   * 3. A residual one newton off, or past the rounding bound, is refused as
   *    inconsistent.
   * 4. A negative witness count, and two predictions at one instant, are refused as
   *    malformed.
   * 5. A valid episode is admitted in the bounded archive and its completed steps
   *    appear by inspection time, with the default live read including all
   *    steps.
   * 6. Both readers refuse a completed step dated before its episode.
   *
   * The allocation law itself belongs to `test_physical_support_wrench`, and
   * binary transport to `test_physical_playback_archive`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the replay invariant for requested, allocated and residual support, and the causal clock shared by live and archived receipts.
   * @evidence contracts/development/testing.md#behavioral-verification Admits typed unsupported and partial wrench predictions, reads a bounded contact episode into and out of an archive, and submits malformed records to both readers.
   * @evidence contracts/development/testing.md#independent-expectations The requested-minus-allocated identity, the 64-ulp bound and samples dated before their episode distinguish valid support, rounding and noncausal replay.
   */
  test("replayed virtual support predictions keep requested minus allocated equal to their residual", (): void => {
    const unsupported: IAutoMoviePhysicalSupportWrench = wrench(
      0,
      0,
      { force: 100, torque: 0 },
      { force: 0, torque: 0 },
    );
    const partial: IAutoMoviePhysicalSupportWrench = wrench(
      1 / 120,
      4,
      { force: 100, torque: 2 },
      { force: 60, torque: 0.5 },
    );
    const verdicts: IWrenchVerdict[] =
      [
        { label: "unsupported prediction", supportWrenches: [unsupported], expected: null },
        { label: "partial allocation", supportWrenches: [unsupported, partial], expected: null },
        {
          label: "rounding at the bound",
          supportWrenches: [nudge(partial, 32 * Number.EPSILON * 100)],
          expected: null,
        },
        {
          label: "false residual",
          supportWrenches: [nudge(partial, 1)],
          expected: "Inconsistent physical playback allocation residual",
        },
        {
          label: "residual past rounding",
          supportWrenches: [nudge(partial, 128 * Number.EPSILON * 100)],
          expected: "Inconsistent physical playback allocation residual",
        },
        {
          label: "negative witness count",
          supportWrenches: [{ ...partial, pointCount: -1 }],
          expected: "Malformed physical playback support-wrench prediction",
        },
        {
          label: "repeated instant",
          supportWrenches: [partial, partial],
          expected: "Malformed physical playback support-wrench prediction",
        },
      ];
    const failures: string[] = [];
    for (const { label, supportWrenches, expected } of verdicts) {
      const accepted: ReturnType<typeof AutoMovieEnginePhysicalPlayback.admitMetadata> =
        AutoMovieEnginePhysicalPlayback.admitMetadata({ ...header(), supportWrenches });
      const refusal: string | null | undefined = accepted.success ? null : accepted.errors[0]?.reason;
      if (refusal !== expected)
        failures.push(`${label}: ${refusal ?? "admitted"}`);
    }
    assert.deepEqual(failures, [], "support-wrench replay admission");

    const contact: IAutoMovieContactReceipt = {
      id: "floor-contact",
      source: "solver",
      start: 0.25,
      end: 1,
      a: { body: "body", bone: "root", shape: "sole", material: "rubber" },
      b: { body: "floor", bone: "floor", shape: "floor", material: "wood" },
      point: { x: 0, y: 0, z: 0 },
      normal: { x: 0, y: -1, z: 0 },
      impulse: 2,
      separation: 0,
      compression: 0,
    };
    const completed: NonNullable<IAutoMovieContactReceipt["samples"]>[number] = {
      start: 0.25,
      end: 0.25 + 1 / 120,
      impulse: 1,
      point: contact.point,
      normal: contact.normal,
      separation: 0,
      compression: 0,
    };
    const valid: IAutoMovieContactReceipt = {
      ...contact,
      samples: [completed, { ...completed, start: 1, end: 1 + 1 / 120 }],
    };
    assert.ok(AutoMovieEnginePhysicalPlayback.admitMetadata({
      ...header(),
      contacts: [valid],
    }).success);
    const earlier: IAutoMovieContactReceipt[] =
      AutoMovieEnginePhysics.prepareSamplePhysicalContactEvents(valid)(0.5);
    const all: IAutoMovieContactReceipt[] =
      AutoMovieEnginePhysics.prepareSamplePhysicalContactEvents(valid)();
    assert.ok(earlier.length === 1 &&
        nclose(earlier[0]!.start, 0.25) &&
        all.length === 2 &&
        nclose(all[1]!.start, 1), "live contact events never read a later completed step");

    const noncausalSamples: IAutoMovieContactReceipt = {
      ...contact,
      samples: [completed, { ...completed, start: -1, end: -1 + 1 / 120 }],
    };
    const contactFailures: string[] = [];
    const admitted: ReturnType<typeof AutoMovieEnginePhysicalPlayback.admitMetadata> =
      AutoMovieEnginePhysicalPlayback.admitMetadata({ ...header(), contacts: [noncausalSamples] });
    if (admitted.success || admitted.errors[0]?.reason !== "Malformed physical playback contact sample")
      contactFailures.push("archive completed clock");
    if (!throwsError(
      () => AutoMovieEnginePhysics.prepareSamplePhysicalContactEvents(noncausalSamples)(),
      "completed contact sample",
    ))
      contactFailures.push("live completed clock");
    assert.deepEqual(contactFailures, [], "contact readers refuse noncausal clocks");
  });
});

describe("AutoMovieEnginePhysicalPlayback.decode", (): void => {
  /**
   * Between cached frames a segment follows the cubic its stored velocities give
   * (`AutoMovieEnginePhysicsCache.at`, `AutoMovieEnginePhysicalPlayback.at`): its
   * path bends where the motion bends, not only at frames, and it falls back to
   * the chord only where the velocities cannot describe the interval.
   *
   * Fixture: a 10 Hz cache over 0.5 s of one body, `ball`, whose root falls under
   * gravity from a launch while it turns by two constant, non-commuting
   * rotations, `exp(w1 t) exp(w2 t) q0`, every frame storing the exact pose and
   * velocities; a second body, `prop`, holds one record throughout.
   *
   * Scenarios:
   *
   * 1. At mid-interval the position equals the parabola and its velocity the
   *    parabola's (the chord misses by `g h^2 / 8`), and the rotation's error is
   *    under a twentieth of the shortest arc's.
   * 2. A contact episode of the root over an interval, or an impulse at an
   *    interval's start, reads that interval as the chord: linear position and
   *    shortest arc.
   * 3. The held prop reads its stored bits between frames.
   * 4. The playback archive stores the held prop's record once and reads every seek
   *    as the cache does, bit for bit.
   */
  test("between cached frames a segment follows the cubic its stored velocities give (`AutoMovieEnginePhysicsCache.at`, `AutoMovieEnginePhysicalPlayback.at`)", async (): Promise<void> => {
    const rate: number = 10;
    const duration: number = 0.5;
    const cache: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
      `sha256:${"b".repeat(64)}`,
      rate,
      duration,
    );
    const held: IAutoMoviePhysicalSegmentState = {
      position: { x: 2, y: 0.25, z: -1 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        30,
      ),
      velocity: { x: 0, y: 0, z: -0 },
      angularVelocity: { x: 0, y: 0, z: 0 },
    };
    for (let frame: number = 0; frame <= duration * rate; frame++)
      cache.frames.push({
        time: frame / rate,
        bodies: {
          ball: { root: truth(frame / rate) },
          prop: { root: structuredClone(held) },
        },
      });
    for (const body of ["ball", "prop"])
      cache.ownership.push({ body, bone: "root", time: 0, kind: "dynamic" });

    // 1.
    const t: number = 0.15;
    const cubic: IAutoMoviePhysicalSegmentState = cache.at(t).bodies.ball!.root!;
    const exact: IAutoMoviePhysicalSegmentState = truth(t);
    const chord: IAutoMoviePhysicalSegmentState = midpoint(
      truth(0.1),
      truth(0.2),
    );
    assert.ok(distance(cubic.position, exact.position) < 1e-12 &&
        distance(cubic.velocity, exact.velocity) < 1e-12 &&
        Math.abs(distance(chord.position, exact.position) - (9.81 * 0.01) / 8) <
          1e-12, "the position and velocity follow the parabola");
    assert.ok(angle(cubic.rotation, exact.rotation) <
        angle(chord.rotation, exact.rotation) / 20, "the rotation follows the composed spin far closer than the arc");

    // 2.
    cache.contacts.push(receipt(0.2, 0.3));
    cache.impulses.push({ body: "ball", time: 0.3 });
    for (const [label, seconds, from] of [
      ["a contact episode", 0.25, 0.2],
      ["an impulse at the interval's start", 0.35, 0.3],
    ] as const) {
      const read: IAutoMoviePhysicalSegmentState =
        cache.at(seconds).bodies.ball!.root!;
      const expected: IAutoMoviePhysicalSegmentState = midpoint(
        cache.frames[Math.round(from * rate)]!.bodies.ball!.root!,
        cache.frames[Math.round(from * rate) + 1]!.bodies.ball!.root!,
      );
      assert.ok(distance(read.position, expected.position) < 1e-12 &&
          angle(read.rotation, expected.rotation) < 1e-12, `${label} reads the chord`);
    }

    // 3.
    const prop: IAutoMoviePhysicalSegmentState =
      cache.at(0.37).bodies.prop!.root!;
    assert.ok(Object.is(prop.velocity.z, -0) &&
        JSON.stringify(prop) === JSON.stringify(held), "a held record reads its own bits");

    // 4.
    const budget: AutoMovieEnginePhysicalPlayback.IDecodeBudget = {
      maximumBytes: 1 << 16,
      maximumFrames: duration * rate + 1,
      maximumSegments: 2,
    };
    const bytes: Uint8Array = archiveValue(await AutoMovieEnginePhysicalPlayback.encode(
      cache,
      budget.maximumBytes,
    ));
    const playback: IAutoMoviePhysicalPlayback =
      archiveValue(await AutoMovieEnginePhysicalPlayback.decode(bytes, cache.identity, budget));
    const seeks: number[] = [0.5, 0.15, 0, 0.25, 0.37, 0.35, 0.1];
    assert.deepEqual({
        records: archiveValue(
          await AutoMovieEnginePhysicalPlayback.decodeResult(
            bytes,
            cache.identity,
            budget,
          )
        ).header.held,
        seeks: seeks.map((s: number): string => JSON.stringify(playback.at(s))),
      }, {
        records: [{ segment: 1, from: 0, to: 5 }],
        seeks: seeks.map((s: number): string => JSON.stringify(cache.at(s))),
      }, "the archive holds the prop once and reads as the cache");
  });

  /**
   * `AutoMovieEnginePhysicalPlayback.encode`, `decode` and `at` read every body's
   * every segment back as the live cache reads it, at any seek order.
   *
   * Fixture: a cache at 4 Hz over 0.5 s of two bodies that carry the same two
   * bone names, every field of every segment in every frame a distinct value
   * (seed 1 + frame + 10 body + 100 segment), each segment dynamic from 0.
   *
   * Scenarios:
   *
   * 1. Seeks at 0, 0.1, 0.25, 0.4 and 0.5 (on and between frames) equal the cache's,
   *    in time order.
   * 2. The same seeks reversed equal them too.
   * 3. With first/limb at rest from frame 0 and second/trunk from frame 1, the
   *    archive names those held runs, stores each held record once (nine of the
   *    twelve), and the same seeks still equal the cache's.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies playback of every body and segment field at frame ticks and between them, independent of seek order.
   * @evidence contracts/development/testing.md#behavioral-verification Encodes and decodes a typed two-body cache whose reused bone names carry distinct per-frame values, then seeks in both directions.
   * @evidence contracts/development/testing.md#independent-expectations Fixture seed values vary by frame, body and segment. Each archived read must exactly equal the corresponding live read at 0, 0.1, 0.25, 0.4 and 0.5 s.
   */
  test("`AutoMovieEnginePhysicalPlayback.encode`, `decode` and `at` read every body's every segment back as the live cache reads it, at any seek order", async (): Promise<void> => {
    const rate: number = 4;
    const duration: number = 0.5;
    const bodies: string[] = ["first", "second"];
    const bones: string[] = ["trunk", "limb"];
    const rotateAboutY: (angleDeg: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    function state(seed: number): IAutoMoviePhysicalSegmentState {
      return {
        position: { x: seed, y: seed + 0.25, z: seed + 0.5 },
        rotation: rotateAboutY(seed),
        velocity: { x: -seed, y: -seed - 0.25, z: -seed - 0.5 },
        angularVelocity: { x: seed / 7, y: seed / 11, z: seed / 13 },
      };
    }
    const cache: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
      `sha256:${"a".repeat(64)}`,
      rate,
      duration,
    );
    for (let frame: number = 0; frame <= duration * rate; frame++)
      cache.frames.push({
        time: frame / rate,
        bodies: Object.fromEntries(
          bodies.map((body: string, b: number) => [
            body,
            Object.fromEntries(
              bones.map((bone: string, s: number) => [
                bone,
                state(1 + frame + 10 * b + 100 * s),
              ]),
            ),
          ]),
        ),
      });
    for (const body of bodies)
      for (const bone of bones)
        cache.ownership.push({ body, bone, time: 0, kind: "dynamic" });
    const budget: AutoMovieEnginePhysicalPlayback.IDecodeBudget = {
      maximumBytes: 1 << 16,
      maximumFrames: duration * rate + 1,
      maximumSegments: bodies.length * bones.length,
    };
    const reader: IAutoMoviePhysicalPlayback =
      archiveValue(await AutoMovieEnginePhysicalPlayback.decode(
        archiveValue(await AutoMovieEnginePhysicalPlayback.encode(cache, budget.maximumBytes)),
        cache.identity,
        budget,
      ));
    const seeks: number[] = [0, 0.1, 0.25, 0.4, 0.5];
    for (const { order, seconds } of [
      { order: "in time", seconds: seeks },
      { order: "out of time", seconds: [...seeks].reverse() },
    ])
      assert.deepEqual(JSON.stringify(seconds.map((t: number) => reader.at(t))), JSON.stringify(seconds.map((t: number) => cache.at(t))), order);

    // 3. first/limb rests from frame 0 and second/trunk from frame 1.
    for (const { body, bone, from } of [
      { body: "first", bone: "limb", from: 0 },
      { body: "second", bone: "trunk", from: 1 },
    ]) {
      const rest: IAutoMoviePhysicalSegmentState = {
        ...cache.frames[from]!.bodies[body]![bone]!,
        velocity: { x: 0, y: 0, z: 0 },
        angularVelocity: { x: 0, y: 0, z: 0 },
      };
      for (let frame: number = from; frame <= duration * rate; frame++)
        cache.frames[frame]!.bodies[body]![bone] = structuredClone(rest);
    }
    const archive: Uint8Array<ArrayBuffer> =
      archiveValue(await AutoMovieEnginePhysicalPlayback.encode(cache, budget.maximumBytes));
    const result: Awaited<ReturnType<typeof AutoMovieEnginePhysicalPlayback.decodeResult>> =
      await AutoMovieEnginePhysicalPlayback.decodeResult(
      archive,
      cache.identity,
      budget,
    );
    const decoded = archiveValue(result);
    const resting: IAutoMoviePhysicalPlayback =
      archiveValue(await AutoMovieEnginePhysicalPlayback.decode(
        archive,
        cache.identity,
        budget,
      ));
    assert.deepEqual({
        held: decoded.header.held,
        records: (archive.length - decoded.offset - 32) / (13 * 8),
        reads: JSON.stringify(seeks.map((t: number) => resting.at(t))),
      }, {
        held: [
          { segment: 1, from: 0, to: 2 },
          { segment: 2, from: 1, to: 2 },
        ],
        records: 3 * bodies.length * bones.length - 3,
        reads: JSON.stringify(seeks.map((t: number) => cache.at(t))),
      }, "held records are stored once and read as the cache reads them");
  });
});

describe("AutoMovieEnginePhysicalPlayback", (): void => {
  /**
   * The handoff between the authored pose and the native solver
   * (`advancePhysicalOwnership`, through `AutoMovieEnginePhysicalSimulation`): a
   * child simulates under a moving authored parent, returns to its authored pose
   * continuously and reactivates, the join keeping the solver's actual state.
   *
   * Scenarios, the moving pair over 1 s, its child dynamic over steps 21 to 44
   * and 57 to 80 and struck at 30:
   *
   * 1. The root stays `authored`; the child is `return` at 0.4 s, `dynamic` again at
   *    0.5 s and `authored` by 1 s; the pivot holds within the handoff limit in
   *    every frame; the return's entry neither resets the velocity nor the
   *    angular velocity; the authored root keeps its interval progress and its
   *    compound turn rate `(pi/9, pi/6 cos(0.4 pi/9), pi/6 sin(0.4 pi/9))`.
   * 2. Restored from the snapshot at 48, the child's collider is where the cache
   *    displays it, and its velocities are the sampled transport's; activating it
   *    keeps its actual pose and velocities.
   * 3. A run resumed from the snapshot equals an uninterrupted one, frames and
   *    ownership, recomputing 36 steps; the ownership survives an archive encode
   *    and decode and reads the same at any second; the child rejoins its
   *    authored pose exactly at 1 s.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes an authored parent and dynamic child switching through return, reactivation, checkpoint restore and archived replay.
   * @evidence contracts/development/testing.md#behavioral-verification Computes the moving pair, restores at interval 48, resumes its solve and compares frame and ownership reads against the uninterrupted run.
   * @evidence contracts/development/testing.md#independent-expectations The intervals determine return at 0.4 s, dynamic again at 0.5 s and authored by 1 s. Analytic parent turn rate, anchor continuity and exact resumed frames check the joins.
   */
  test("the handoff between the authored pose and the native solver (`advancePhysicalOwnership`, through `AutoMovieEnginePhysicalSimulation`)", async (): Promise<void> => {
    const body: IAutoMoviePhysicalSimulationInput.IBody = physicalMovingPair(1);
    for (const [step, target] of body.targets.entries())
      target.dynamicSegments =
        (step >= 21 && step <= 44) || (step >= 57 && step <= 80) ? ["child"] : [];
    const input: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input([body], 1);
    input.substeps = 8;
    input.checkpointEvery = 12;
    input.impulses.push({
      step: 30,
      body: body.id,
      bone: "child",
      point: { x: 0.1, y: 1.5, z: 0 },
      impulse: { x: 0, y: 0, z: 0.02 },
    });
    const baseline: IAutoMoviePhysicalSimulation =
      requirePhysicalSimulationFixture(await Simulation.compute(input));
    const cache = baseline.cache;

    // 1. The authority sequence and the join.
    assert.deepEqual([
        cache.ownershipAt(body.id, "root", 0.4),
        cache.ownershipAt(body.id, "child", 0.4),
        cache.ownershipAt(body.id, "child", 0.5),
        cache.ownershipAt(body.id, "child", 1),
      ], ["authored", "return", "dynamic", "authored"], "the authority sequence");
    const joint = body.profile.joints[0]!;
    assert.ok(cache.frames.every(
        (frame): boolean =>
          AutoMovieEngineVector3.distance(
            AutoMovieEnginePhysics.preparePhysicalSupportPoint(
              joint.parentFrame.position,
            )(frame.bodies[body.id]!.root!),
            AutoMovieEnginePhysics.preparePhysicalSupportPoint(
              joint.childFrame.position,
            )(frame.bodies[body.id]!.child!),
          ) < body.handoffLimits!.maximumLinearError,
      ), "the pivot holds");
    const entering = cache.at(44 / 120).bodies[body.id]!.child!;
    const returning = cache.at(45 / 120).bodies[body.id]!.child!;
    const authored = cache.at(0.4).bodies[body.id]!.root!;
    assert.ok(AutoMovieEngineVector3.distance(entering.velocity, returning.velocity) <
        LINEAR_JUMP &&
        AutoMovieEngineVector3.distance(
          entering.angularVelocity,
          returning.angularVelocity,
        ) < ANGULAR_JUMP &&
        vclose(
          authored.position,
          body.targets[48]!.segments.root!.position,
          AUTHORED_PLACE,
        ) &&
        nclose(authored.velocity.x, 0.4, AUTHORED_RATE) &&
        nclose(authored.angularVelocity.x, Math.PI / 9, 0.001) &&
        nclose(
          authored.angularVelocity.y,
          (Math.PI / 6) * Math.cos((0.4 * Math.PI) / 9),
          0.001,
        ) &&
        nclose(
          authored.angularVelocity.z,
          (Math.PI / 6) * Math.sin((0.4 * Math.PI) / 9),
          0.001,
        ), "a continuous join");

    // 2. The solver's state at the join.
    function restored(): AutoMovieEngineXpbdBody {
      const bound = Simulation.bindWorld(
        AutoMovieEngineXpbdWorld.restoreSnapshot(cache.checkpoints[48]!),
        baseline.input,
        true,
      );
      const at = bound.ids.indexOf(body.id);
      return bound.segments[at]![bound.bones[at]!.indexOf("child")]!;
    }
    const actual: AutoMovieEngineXpbdBody = restored();
    const displayed = cache.at(0.4).bodies[body.id]!.child!;
    const previous = cache.at(47 / 120).bodies[body.id]!.child!;
    const next = cache.at(49 / 120).bodies[body.id]!.child!;
    const com = body.profile.segments.find(
      (segment: IAutoMoviePhysicalSegment): boolean => segment.bone === "child",
    )!.centerOfMass;
    const delta = AutoMovieEngineQuaternion.multiply(
      next.rotation,
      AutoMovieEngineQuaternion.inverse(previous.rotation),
    );
    const norm: number = Math.hypot(delta.x, delta.y, delta.z);
    const scale: number =
      (120 * Math.atan2(norm, Math.abs(delta.w)) * (delta.w < 0 ? -1 : 1)) / norm;
    assert.ok(vclose(actual.translation(), displayed.position) &&
        qclose(actual.rotation(), displayed.rotation) &&
        AutoMovieEngineVector3.distance(
          actual.linvel(),
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.subtract(
              AutoMovieEnginePhysics.preparePhysicalSupportPoint(com)(next),
              AutoMovieEnginePhysics.preparePhysicalSupportPoint(com)(previous),
            ),
            60,
          ),
        ) < COM_RATE &&
        AutoMovieEngineVector3.distance(actual.angvel(), {
          x: delta.x * scale,
          y: delta.y * scale,
          z: delta.z * scale,
        }) < TURN_RATE, "the solver at the join");
    const bound = Simulation.bindWorld(
      AutoMovieEngineXpbdWorld.restoreSnapshot(cache.checkpoints[48]!),
      baseline.input,
      true,
    );
    const at = bound.ids.indexOf(body.id);
    const child = bound.segments[at]![bound.bones[at]!.indexOf("child")]!;
    const before = {
      position: child.translation(),
      rotation: child.rotation(),
      linear: child.linvel(),
      angular: child.angvel(),
    };
    const target: IAutoMoviePhysicalSimulationInput.ITarget = {
      ...baseline.input.bodies[0]!.targets[49]!,
      dynamicSegments: ["child"],
    };
    const goals: AutoMovieEnginePhysics.IAdvancePhysicalOwnershipInput["goals"] =
      {};
    for (const [bone, pose] of Object.entries(target.segments))
      goals[bone] = Simulation.prepareTargetSampler(
        baseline.input.bodies[0]!.targets[48]!.segments[bone]!,
        pose,
        120,
      )(1);
    AutoMovieEnginePhysics.prepareAdvancePhysicalOwnership({
      body: baseline.input.bodies[0]!,
      bound,
      nativeRate: 120 * 8,
    })({ target, goals, tick: 49 * 8 });
    assert.ok(child.isDynamic() &&
        vclose(child.translation(), before.position) &&
        qclose(child.rotation(), before.rotation) &&
        vclose(child.linvel(), before.linear) &&
        vclose(child.angvel(), before.angular), "activation keeps the actual state");

    // 3. Resume and replay.
    const changed: IAutoMoviePhysicalSimulationInput.IInput =
      structuredClone(input);
    changed.impulses.push({
      step: 94,
      body: body.id,
      bone: "child",
      point: { x: 0, y: 1.5, z: 0 },
      impulse: { x: 0, y: 0, z: 0 },
    });
    const fresh: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(changed));
    const resumed: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(
      changed,
      baseline,
    ));
    assert.deepEqual([
        JSON.stringify(resumed.cache.frames) ===
          JSON.stringify(fresh.cache.frames),
        JSON.stringify(resumed.cache.ownership) ===
          JSON.stringify(fresh.cache.ownership),
        resumed.recomputedSteps,
      ], [true, true, 36], "a resumed run is the uninterrupted one");
    const playback: IAutoMoviePhysicalPlayback = archiveValue(
      await Playback.decode(
        archiveValue(await Playback.encode(fresh.cache, 1_000_000)),
        fresh.cache.identity,
        { maximumBytes: 1_000_000, maximumFrames: 121, maximumSegments: 2 },
      ),
    );
    assert.deepEqual([0, 0.174, 0.4, 0.471, 0.8, 1].map(
        (seconds: number): boolean =>
          playback.ownershipAt(body.id, "child", seconds) ===
          fresh.cache.ownershipAt(body.id, "child", seconds),
      ), [true, true, true, true, true, true], "the archived ownership");
    const end: IAutoMovieRigidTransform =
      fresh.cache.at(1).bodies[body.id]!.child!;
    assert.ok(JSON.stringify(playback.ownership) ===
        JSON.stringify(fresh.cache.ownership) &&
        vclose(end.position, body.targets[120]!.segments.child!.position) &&
        qclose(end.rotation, body.targets[120]!.segments.child!.rotation), "rejoined");
  });
});

describe("AutoMovieEnginePhysicalPlayback.ownershipAt", (): void => {
  /**
   * The playback's segment ownership (`IAutoMoviePhysicsCache.ownership`, read by
   * `ownershipAt`): who drives each segment at a second, the authored pose, the
   * native solver or the return between them, on a minimal world.
   *
   * Scenarios:
   *
   * 1. A ball dynamic over steps 1 to 24 and from 49 on, at 3, 8 and 32 substeps:
   *    every authority time is non-negative, increasing and on the `120 s`
   *    substep grid; it is dynamic at 0 and at the exact completion 0.4 s; the
   *    ownership survives an archive encode and decode.
   * 2. A hinged pair entering with a 1 mm pivot residual returns from it
   *    continuously, converging to the pivot at 0.3 m by 0.4 s.
   * 3. A parent returning while its child stays dynamic is `return` at 0.2 s, the
   *    child `dynamic` at 0.35 s, the parent `authored` at 0.4 s.
   * 4. A soft sphere compressed into the floor still completes its return.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains segment authority on the native substep clock, mixed parent-child handoffs and admissible compressed return.
   * @evidence contracts/development/testing.md#behavioral-verification Computes sphere and hinged-pair playback at multiple substep counts, reads segment authorities and compares archived metadata.
   * @evidence contracts/development/testing.md#independent-expectations Tick arithmetic requires increasing nonnegative times and exact reactivation at 0.4 s. The 1 mm inherited error converges to the 0.3 m anchor while child and parent preserve their separate ownership.
   */
  test("the playback's segment ownership (`IAutoMoviePhysicsCache.ownership`, read by `ownershipAt`)", async (): Promise<void> => {
    for (const substeps of [3, 8, 32]) {
      const ball: IAutoMoviePhysicalSimulationInput.IBody = PhysicalFixtures.body(
        "clock",
        PhysicalFixtures.sphere(),
        0.6,
      );
      for (const [step, target] of ball.targets.entries()) {
        target.dynamicSegments =
          (step >= 1 && step <= 24) || step >= 49 ? ["root"] : [];
        target.segments.root!.position.x = step / 120;
      }
      const input: IAutoMoviePhysicalSimulationInput.IInput =
        PhysicalFixtures.input([ball], 0.6);
      input.substeps = substeps;
      const run: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(input));
      let previous: number = 0;
      for (const entry of run.cache.ownership) {
        assert.ok(entry.time >= previous &&
            entry.time >= 0 &&
            Math.abs(
              entry.time * 120 * substeps -
                Math.round(entry.time * 120 * substeps),
            ) < GRID, "authority times stay on the nonnegative rational tick grid");
        previous = entry.time;
      }
      assert.equal(run.cache.ownershipAt(ball.id, "root", 0), "dynamic", "first-interval activation begins at zero");
      assert.equal(run.cache.ownershipAt(ball.id, "root", 0.4), "dynamic", "reactivation owns the exact completion boundary");
      const encoded: Uint8Array = archiveValue(await Playback.encode(run.cache, 1_000_000));
      const replay: IAutoMoviePhysicalPlayback = archiveValue(
        await Playback.decode(
          encoded,
          run.cache.identity,
          { maximumBytes: 1_000_000, maximumFrames: 73, maximumSegments: 1 },
        ),
      );
      assert.deepEqual(JSON.stringify(replay.ownership), JSON.stringify(run.cache.ownership), "rational boundary metadata round trip");
    }
    const inherited: IAutoMoviePhysicalSimulationInput.IBody = pair(0.4);
    inherited.handoffLimits = {
      maximumLinearError: 0.005,
      maximumJointViolation: 0.01,
    };
    inherited.targets[0]!.segments.child!.position.x += 0.001;
    for (const [step, target] of inherited.targets.entries())
      target.dynamicSegments = step === 0 ? ["root", "child"] : [];
    const inheritedInput: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input([inherited], 0.4);
    inheritedInput.substeps = 8;
    const returned: IAutoMoviePhysicalSimulation =
      requirePhysicalSimulationFixture(await Simulation.compute(inheritedInput));
    const initial: (typeof returned.cache.frames)[number]["bodies"][string][string] =
      returned.cache.at(0).bodies[inherited.id]!.child!;
    const first: typeof initial = returned.cache.at(1 / 120).bodies[inherited.id]!
      .child!;
    assert.ok(Math.abs(initial.position.x - 0.301) < PhysicalTolerance.CONVERGED &&
        Math.abs(first.velocity.x - initial.velocity.x) < 0.03 &&
        Math.abs(first.position.x - 0.3) > PhysicalTolerance.CONVERGED, "entry retains admitted native error and velocity");
    assert.ok(Math.abs(
        returned.cache.at(0.4).bodies[inherited.id]!.child!.position.x - 0.3,
      ) < PhysicalTolerance.CONVERGED, "inherited error converges to the fixed pivot");
    const mixed: IAutoMoviePhysicalSimulationInput.IBody = pair(0.4);
    mixed.handoffLimits = {
      maximumLinearError: 0.005,
      maximumJointViolation: 0.01,
    };
    for (const [step, target] of mixed.targets.entries())
      target.dynamicSegments = step <= 12 ? ["root", "child"] : ["child"];
    const mixedInput: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input([mixed], 0.4);
    Object.assign(mixedInput, {
      substeps: 8,
    });
    mixedInput.impulses.push({
      step: 1,
      body: mixed.id,
      bone: "root",
      point: { x: 0, y: 2, z: 0 },
      impulse: { x: 2, y: 0, z: 0 },
    });
    const attached: IAutoMoviePhysicalSimulation =
      requirePhysicalSimulationFixture(await Simulation.compute(mixedInput));
    assert.equal(attached.cache.ownershipAt(mixed.id, "root", 0.2), "return", "parent returns while child remains dynamic");
    assert.equal(attached.cache.ownershipAt(mixed.id, "child", 0.35), "dynamic", "mixed child retains native authority");
    assert.equal(attached.cache.ownershipAt(mixed.id, "root", 0.4), "authored", "parent completes authored return");
    const soft: IAutoMoviePhysicalSimulationInput.IBody = PhysicalFixtures.body(
      "soft",
      PhysicalFixtures.sphere(0.1, 0.1),
      0.3,
    );
    for (const [step, target] of soft.targets.entries()) {
      target.dynamicSegments = step === 0 ? ["root"] : [];
      target.segments.root!.position.y = 0.08;
    }
    const softInput: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input([soft], 0.3);
    softInput.floor = 0;
    softInput.substeps = 8;
    const compressed: IAutoMoviePhysicalSimulation =
      requirePhysicalSimulationFixture(await Simulation.compute(softInput));
    assert.equal(compressed.cache.ownershipAt(soft.id, "root", 0.3), "authored", "material compression remains admissible during return");
  });
});
