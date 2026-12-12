import { requirePhysicalSimulationFixture } from "../internal/test/engine/requirePhysicalSimulationFixture";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieContactReceipt as Receipt,
  IAutoMovieFootfallPattern as Pattern,
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalControllerCheckpoint,
  IAutoMoviePhysicalProfile as P,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieVector3 as V,
} from "@automovie/interface";

import {
  AutoMovieEnginePhysicalSimulation as Simulation,
  AutoMovieEnginePhysicalSupportCollector as Collector,
  AutoMovieEnginePhysicalSupportCollector as Supports,
  type AutoMovieEngineXpbdBody,
  type AutoMovieEngineXpbdCollider,
  AutoMovieEngineXpbdWorld,
} from "../index";
import { PhysicalFixtures } from "../internal/test/engine/PhysicalFixtures";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";

/**
 * Floor friction of these cases: unlike the binding's 0.7, so a guessed
 * coefficient cannot pass.
 */
const FLOOR_FRICTION: number = 0.3;

/** Friction of the box's material. */
const BOX_FRICTION: number = 0.9;

/** Contact depth the world leaves uncorrected in the landing case, metres. */
const ALLOWED: number = 1e-5;

/**
 * Whether a resting sphere's one support is loaded, with gravity cancelled by
 * an upward force and then without it.
 */
function landing(): boolean[] {
  const profile: P = PhysicalFixtures.sphere(0.125);
  profile.segments[0]!.neutral.position.y = 0.125;
  profile.centerOfMass.y = 0.125;
  const pattern: Pattern = {
    id: "one-carrier",
    minimumSupports: 0,
    limbs: [
      {
        bone: "root",
        chain: ["root"],
        localPoint: { x: 0, y: -0.125, z: 0 },
        phase: 0,
        duty: 1,
        offset: { forward: 0, left: 0 },
        stride: [],
      },
    ],
  };
  const world: AutoMovieEngineXpbdWorld = new AutoMovieEngineXpbdWorld({
    x: 0,
    y: -9.81,
    z: 0,
  });
  world.timestep = 1 / 960;
  world.allowedError = ALLOWED;
  const rigid: AutoMovieEngineXpbdBody = world.createBody(true, {
    position: { x: 0, y: 0.125 - ALLOWED / 2, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  });
  rigid.setMass(
    1,
    { x: 0, y: 0, z: 0 },
    profile.segments[0]!.inertia,
    profile.segments[0]!.inertiaRotation,
  );
  const source: AutoMovieEngineXpbdCollider = world.createCollider(
    rigid,
    profile.segments[0]!.shapes[0]!,
    0,
    0,
    false,
  );
  const floor: AutoMovieEngineXpbdCollider = world.createCollider(
    world.createBody(false, {
      position: { x: 0, y: -0.5, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    }),
    box("floor", { x: 2, y: 0.5, z: 2 }),
    0.7,
    0,
    false,
  );
  const colliders: Receipt["a"][] = [];
  colliders[source.handle] = {
    body: "assembly",
    bone: "root",
    shape: "surface",
    material: "solid",
  };
  colliders[floor.handle] = {
    body: "floor",
    bone: "floor",
    shape: "floor",
    material: "floor",
  };
  rigid.addForce({ x: 0, y: 9.81, z: 0 });
  const loaded: boolean[] = [];
  for (const tick of [1, 2]) {
    if (tick === 2) rigid.resetForces();
    world.prepareStep()();
    const supports = Collector.prepareCollect({
      world,
      body: "assembly",
      profile,
      pattern,
      segments: [rigid],
      colliders,
      dt: 1 / 960,
    })([], tick / 960);
    loaded.push(
      supports.length === 1 &&
        supports[0]!.samples.length > 0 &&
        supports[0]!.samples.every((point) => point.carrier === "root") &&
        supports[0]!.loaded,
    );
  }
  return loaded;
}

/** A box shape of the given half extents centred on its body. */
function box(id: string, halfExtents: V): IAutoMoviePhysicalShape {
  return {
    id,
    material: id,
    kind: "box",
    halfExtents,
    transform: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
}

function sample(start: number, end: number, impulse: number, x: number): Receipt.ISample {
  return {
    start,
    end,
    impulse,
    appliedImpulse: { a: impulse, b: 0 },
    point: { x, y: 0, z: 0 },
    normal: { x: 0, y: -1, z: 0 },
    separation: 0,
    compression: 0,
  };
}

function episode(id: string, samples: Receipt.ISample[]): Receipt {
  return {
    id,
    source: "solver",
    start: samples[0]!.start,
    end: samples.at(-1)!.start,
    a: { body: "pad", bone: "root", shape: "surface", material: "solid" },
    b: { body: "floor", bone: "floor", shape: "floor", material: "floor" },
    point: samples[0]!.point,
    normal: samples[0]!.normal,
    impulse: samples[0]!.impulse,
    separation: 0,
    compression: 0,
    samples,
  };
}

describe("AutoMovieEnginePhysicalSupportCollector", (): void => {
  /**
   * `AutoMovieEnginePhysicalSupportCollector` reads a body's supports from one
   * solver step: the floor points that step's manifold found pressing under a
   * downward-facing normal, with the pair's own combined friction, and a support
   * loaded only by a positive floor impulse.
   *
   * Scenarios, one step of 1/960 s:
   *
   * 1. Both collider creation orders admit contacts on the floor's top face and
   *    refuse contacts on its underside.
   * 2. A box a kinematic lifter turns during the step keeps every floor point the
   *    step found pressing, read where the contact was found.
   * 3. Every sample carries the pair's combined friction, the mean of 0.9 and 0.3.
   * 4. A sphere resting half the allowed error deep under an upward force that
   *    cancels gravity is collected unloaded; without the force it is loaded.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes support acquisition from upward floor contact, pair friction and the distinction between touching and carrying positive impulse.
   * @evidence contracts/development/testing.md#behavioral-verification Steps native fixtures at 1/960 s with reversed collider order, a turning kinematic lifter and a sphere with or without upward load cancellation.
   * @evidence contracts/development/testing.md#independent-expectations Top contacts qualify in either creation order and underside contacts fail. Material friction averages to 0.6 and only the positive-impulse sphere is loaded.
   */
  test("`AutoMovieEnginePhysicalSupportCollector` reads a body's supports from one solver step", async (): Promise<void> => {
    const findings: string[] = [];
    for (const underside of [false, true])
      for (const floorFirst of [false, true])
        inspect(underside, floorFirst, false);
    inspect(false, true, true);
    assert.deepEqual(findings, [], "actual oriented touching solver witnesses");
    assert.deepEqual(landing(), [
      false,
      true,
    ], "loaded only by a positive impulse");

    /** Step one world and compare the collected samples with its floor manifold. */
    function inspect(
      underside: boolean,
      floorFirst: boolean,
      lifted: boolean,
    ): void {
      const profile: P = PhysicalFixtures.sphere();
      const segment: IAutoMoviePhysicalSegment = profile.segments[0]!;
      segment.shapes = [
        {
          id: "box",
          material: "solid",
          kind: "box",
          halfExtents: { x: 0.2, y: 0.1, z: 0.2 },
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
      ];
      segment.inertia = { x: 1 / 60, y: 2 / 75, z: 1 / 60 };
      profile.materials[0]!.friction = BOX_FRICTION;
      const pattern: Pattern = {
        id: "one-box",
        minimumSupports: 0,
        limbs: [
          {
            bone: "root",
            chain: ["root"],
            localPoint: { x: 0, y: -0.1, z: 0 },
            phase: 0,
            duty: 1,
            offset: { forward: 0, left: 0 },
            stride: [],
          },
        ],
      };
      const world: AutoMovieEngineXpbdWorld = new AutoMovieEngineXpbdWorld({
        x: 0,
        y: 0,
        z: 0,
      });
      world.timestep = 1 / 960;
      world.contactFrequency = 240;
      const rigid: AutoMovieEngineXpbdBody = world.createBody(true, {
        // The lifted box starts 10 mm into the floor, so the floor and the lifter
        // both act on it in the same step.
        position: { x: 0, y: underside ? -1.099 : lifted ? 0.09 : 0.099, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      });
      rigid.setMass(
        segment.mass,
        segment.centerOfMass,
        segment.inertia,
        segment.inertiaRotation,
      );
      function ground(): AutoMovieEngineXpbdCollider {
        return world.createCollider(
          world.createBody(false, {
            position: { x: 0, y: -0.5, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          }),
          box("floor", { x: 2, y: 0.5, z: 2 }),
          FLOOR_FRICTION,
          0,
          false,
        );
      }
      const early: AutoMovieEngineXpbdCollider | undefined = floorFirst
        ? ground()
        : undefined;
      const source: AutoMovieEngineXpbdCollider = world.createCollider(
        rigid,
        segment.shapes[0]!,
        BOX_FRICTION,
        0,
        false,
      );
      const floor: AutoMovieEngineXpbdCollider = early ?? ground();

      // A kinematic lifter under the box's +x end pushes that end up, which
      // turns the box about z and presses its -x end into the floor.
      if (lifted)
        world.createCollider(
          world.createBody(false, {
            position: { x: 0.15, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          }),
          box("lifter", { x: 0.05, y: 0.05, z: 0.25 }),
          0,
          0,
          false,
        );
      world.prepareStep()();
      const manifold: AutoMovieEngineXpbdWorld.IManifold | undefined = world
        .manifolds()
        .find(
          (candidate: AutoMovieEngineXpbdWorld.IManifold): boolean =>
            (candidate.a === source && candidate.b === floor) ||
            (candidate.a === floor && candidate.b === source),
        );
      const downward: boolean =
        manifold !== undefined &&
        manifold.normal.y * (manifold.a === source ? 1 : -1) < -0.5;
      const pressing: V[] =
        manifold && downward
          ? manifold.points
              .filter(
                (point: AutoMovieEngineXpbdWorld.IManifoldPoint): boolean =>
                  point.separation <= 0,
              )
              .map(
                (point: AutoMovieEngineXpbdWorld.IManifoldPoint): V =>
                  point.point,
              )
          : [];
      const identities: Receipt["a"][] = [];
      identities[source.handle] = {
        body: "box",
        bone: "root",
        shape: "box",
        material: "solid",
      };
      identities[floor.handle] = {
        body: "floor",
        bone: "floor",
        shape: "floor",
        material: "floor",
      };
      const actual = Collector.prepareCollect({
        world,
        body: "box",
        profile,
        pattern,
        segments: [rigid],
        colliders: identities,
        dt: 1 / 960,
      })([], 1 / 960);
      const label: string = JSON.stringify({ underside, floorFirst, lifted });
      if (!manifold || (!underside && !pressing.length))
        findings.push(
          `${label}: the fixture did not establish the intended contact ${JSON.stringify(
          {
            normal: manifold?.normal,
            separations: manifold?.points.map(
              (point: AutoMovieEngineXpbdWorld.IManifoldPoint): number =>
                point.separation,
            ),
            points: manifold?.points.map(
              (point: AutoMovieEngineXpbdWorld.IManifoldPoint): V =>
                point.point,
            ),
          },
        )}`,
        );
      const expected: string[] = [
        ...new Set(pressing.map((point: V): string => JSON.stringify(point))),
      ].sort((a: string, b: string): number => a.localeCompare(b));
      const observed: string[] = actual
        .flatMap((support: (typeof actual)[number]): string[] =>
          support.samples.map(
            (sample: (typeof support.samples)[number]): string =>
              JSON.stringify(sample.point),
          ),
        )
        .sort((a: string, b: string): number => a.localeCompare(b));
      if (JSON.stringify(expected) !== JSON.stringify(observed))
        findings.push(
          `${label}: non-supporting witnesses admitted or pressing ones dropped ${JSON.stringify({ expected, observed })}`,
        );
      const combined: number = (BOX_FRICTION + FLOOR_FRICTION) / 2;
      for (const support of actual)
        for (const sample of support.samples)
          if (Math.abs(sample.friction - combined) > PhysicalTolerance.ROUNDING)
            findings.push(
              `${label}: combined friction ${combined} replaced by ${sample.friction}`,
            );
    }
  });

  /**
   * Read compliant support from the causal receipt prefix.
   *
   * Scenarios:
   *
   * 1. A future zero-impulse sample leaves the preceding load visible before its
   *    second. At that second it suppresses the load. Another receipt expired
   *    earlier and never supports the limb, whatever its impulse.
   * 2. A native resume reconstructs the support index once from its restored
   *    prefix. Expired receipts remain in the ledger without being rescanned
   *    through the remaining native substeps.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the causal boundary and native restore cost witness.
   * @evidence contracts/development/testing.md#behavioral-verification Reads synthetic receipt samples through the public support collector and resumes a short native bake through the public simulation entry.
   * @evidence contracts/development/testing.md#independent-expectations The exact sample start and expiry select the impulse witness. Stale sample access is counted by the fixture, independent of wall time.
   */
  test("read compliant support from the causal receipt prefix", async (): Promise<void> => {
    const dt: number = 1 / 960;
    const profile = PhysicalFixtures.sphere(0.125, 0.001);
    const pattern: IAutoMovieFootfallPattern = {
      id: "single-patch",
      minimumSupports: 0,
      limbs: [
        {
          bone: "root",
          chain: ["root"],
          localPoint: { x: 0, y: -0.125, z: 0 },
          phase: 0,
          duty: 1,
          offset: { forward: 0, left: 0 },
          stride: [{ speed: 0, length: 0.1 }],
        },
      ],
    };
    const world: AutoMovieEngineXpbdWorld = new AutoMovieEngineXpbdWorld({
      x: 0,
      y: 0,
      z: 0,
    });
    const rigid = world.createBody(false, profile.segments[0]!.neutral);
    const read = Supports.prepareCollect({
      world,
      body: "pad",
      profile,
      pattern,
      segments: [rigid],
      colliders: [],
      dt,
    });
    const expired: Receipt = episode("expired", [sample(0, 0.125, 80, 9)]);
    const first: Receipt = episode("first", [
      sample(0.875, 1, 2, 3),
      sample(1, 1.125, 0, 4),
    ]);
    const second: Receipt = episode("second", [sample(0.875, 1, 1, 1)]);
    const receipts: Receipt[] = [expired, first, second];
    const prior = read(receipts, 1 - dt)[0];
    assert.deepEqual(prior?.samples.map(({ point }) => point.x), [3, 1], "the latest causal positive samples remain in receipt order");
    const now = read(receipts, 1)[0];
    assert.deepEqual(now?.samples.map(({ point }) => point.x), [1], "an eligible zero-impulse sample does not revive its preceding load");

    const duration: number = 6 / 120;
    const body: IAutoMoviePhysicalSimulationInput.IBody = PhysicalFixtures.body(
      "pad",
      profile,
      duration,
    );
    body.actuation = "internal";
    body.supportTracking = { pattern, stiffness: 1, damping: 1, maximumForce: 1 };
    for (const target of body.targets) target.strength = 1;
    const input = PhysicalFixtures.input([body], duration);
    input.substeps = 8;
    input.checkpointEvery = 2;
    const previous = requirePhysicalSimulationFixture(await Simulation.compute(input));
    const checkpoint: IAutoMoviePhysicalControllerCheckpoint =
      previous.cache.controllerCheckpoints[2]!;
    let sampleReads: number = 0;
    const stale: Receipt[] = Array.from({ length: 32 }, (_, index): Receipt => {
      const samples: Receipt.ISample[] = [sample(0, 1 / 120, 4, index)];
      const receipt: Receipt = episode(`old-${index}`, samples);
      return {
        ...receipt,
        get samples(): Receipt.ISample[] {
          sampleReads++;
          return samples;
        },
      };
    });
    previous.cache.contacts.unshift(...stale);
    checkpoint.contactCount += stale.length;
    const edited: IAutoMoviePhysicalSimulationInput.IInput = structuredClone(
      input,
    );
    edited.bodies[0]!.targets[3]!.segments.root!.position.x = 0.001;
    const resumed = requirePhysicalSimulationFixture(await Simulation.compute(edited, previous));
    assert.ok(resumed.cache.frames[2] === previous.cache.frames[2] &&
        resumed.cache.contacts[0] === stale[0] &&
        sampleReads === stale.length, "the checkpoint prefix is reused and stale receipts are read once");
  });
});
