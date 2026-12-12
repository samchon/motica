import { requirePhysicalSimulationFixture } from "../internal/test/engine/requirePhysicalSimulationFixture";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAuditPhysicalOutcomes,
  IAutoMovieContactReceipt,
  IAutoMovieContactReceipt as Receipt,
  IAutoMovieFitPhysicalWholeBodyTarget,
  IAutoMovieMotionAudit,
  IAutoMoviePerformanceMode,
  IAutoMoviePhysicalControllerCheckpoint,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalMaterial,
  IAutoMoviePhysicalPlayback,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalProfile as P,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSegmentState,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionAudit as Audit,
  AutoMovieEnginePhysicalPlayback,
  AutoMovieEnginePhysicalGeometry,
  AutoMovieEnginePhysicalSimulation,
  AutoMovieEnginePhysicalSimulation as Simulation,
  AutoMovieEnginePhysicalTargetInterval,
  AutoMovieEnginePhysics,
  AutoMovieEnginePhysicsCache,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  AutoMovieEngineXpbdWorld,
  type IAutoMovieEnginePhysicalBinding,
  type IAutoMovieEnginePhysicalSimulationCheckpointCapture,
} from "../index";
import { PhysicalFixtures } from "../internal/test/engine/PhysicalFixtures";
import { physicalMovingPair } from "../internal/test/engine/physicalMovingPair";
import {
  PhysicalModelFixtures,
} from "../internal/test/engine/PhysicalModelFixtures";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";

test("reports a missing coupled participant before certifying a simulation", async () => {
  const input = workload(COUNT);
  input.bodies[0]!.targets[1]!.coupledGroup = "pair";

  const identity = Simulation.identity(input);
  assert(!identity.success);
  assert.equal(identity.value, null);
  const baked = await Simulation.compute(input);
  assert(!baked.success);
  assert.equal(baked.value, null);
  assert.deepEqual(baked.errors, identity.errors);
  const failure = baked.errors[0]!;
  assert.equal(failure.domain, "physical-coupled-target");
  assert(failure.domain === "physical-coupled-target");
  assert.equal(failure.value.kind, "refused");
  assert.equal(failure.value.reason, "membership");
  assert.equal(failure.value.step, 1);
  assert.equal(failure.value.group, "pair");
  assert.deepEqual(failure.value.members, ["a"]);
  assert.equal(failure.location.filmTime, 1 / input.rate);
});

test("a missing kinematic coupling keeps the authored frame available", async () => {
  const input = workload(COUNT);
  input.contactTolerance = 0.0001;
  for (const body of input.bodies) body.mode = { kind: "kinematic" };
  input.bodies[0]!.targets[1]!.coupledGroup = "pair";
  const geometry = await AutoMovieEnginePhysicalGeometry.prepare();
  const authored = AutoMovieEnginePhysics.prepareCreatePhysicalKinematicFrame(input);
  const bind = AutoMovieEnginePhysics.prepareBindPhysicalKinematicFrame(input, geometry);
  const warmup = bind(0, authored(0), undefined);
  assert(warmup.success);

  const frame = authored(1);
  const result = bind(1, frame, warmup.value.frame);
  assert(!result.success);
  assert.equal(result.value.frame, frame);
  assert.deepEqual(result.value.contacts, []);
  const finding = result.errors[0]!;
  assert(finding.domain === "physical-coupled-target");
  assert.equal(finding.value.reason, "declaration");
  assert.equal(finding.location.filmTime, frame.time);
});

test("reports segment and step budget breaches before taking a solver step", async () => {
  const input = workload(COUNT);
  input.maximumSegments = 1;
  const segmentBudget = await Simulation.compute(input);
  assert(!segmentBudget.success);
  assert.equal(segmentBudget.value, null);
  assert.equal(segmentBudget.errors[0]!.kind, "budget");
  assert.equal(segmentBudget.errors[0]!.path, "$input.maximumSegments");
  assert.equal(segmentBudget.errors[0]!.value, input.bodies.length);

  input.maximumSegments = 2;
  input.maximumSteps = COUNT - 1;
  const identity = Simulation.identity(input);
  assert(!identity.success);
  assert.equal(identity.errors[0]!.kind, "budget");
  assert.equal(identity.errors[0]!.path, "$input.maximumSteps");
  assert.equal(identity.errors[0]!.value, COUNT);
});

test("a solved floor-domain escape returns only the completed frames", async () => {
  const ball = PhysicalFixtures.body("moving", PhysicalFixtures.sphere(), 0.25);
  const input = PhysicalFixtures.input([ball], 0.25);
  input.floorBounds.min.x = -0.16;
  input.floorBounds.max.x = 0.16;
  input.impulses.push({
    step: 3, body: ball.id, bone: "root",
    point: { x: 0, y: 1, z: 0 }, impulse: { x: 6, y: 0, z: 0 },
  });
  const solved = await Simulation.compute(input);
  assert(!solved.success);
  assert(solved.value !== null);
  assert.equal(solved.value.end, solved.value.frames.at(-1)!.time);
  assert(solved.value.frames.length >= 3);
  const error = solved.errors[0]!;
  assert.equal(error.kind, "floor-domain");
  assert.equal(error.path, "$input.floorBounds");
  assert.equal(error.location?.subject, ball.id);
  assert(error.location?.filmTime !== undefined && error.location.filmTime > solved.value.end);
});

/** A solver episode between the floor and the ball, sampled at these steps. */
function receipt(id: string, steps: number[]): IAutoMovieContactReceipt {
  return {
    id,
    source: "solver",
    start: steps[0]! / 120,
    end: steps.at(-1)! / 120,
    a: { body: "floor", bone: "floor", shape: "floor", material: "floor" },
    b: { body: "ball", bone: "root", shape: "surface", material: "solid" },
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    impulse: steps.length,
    separation: 0,
    compression: 0,
    samples: steps.map(sample),
  };
}

/** One completed step's sample at a 120 Hz step. */
function sample(
  step: number,
): NonNullable<IAutoMovieContactReceipt["samples"]>[number] {
  return {
    start: step / 120,
    end: (step + 1) / 120,
    impulse: step,
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    separation: 0,
    compression: 0,
  };
}

/** A settled body's held record. */
const HELD: IAutoMoviePhysicalSegmentState = {
  position: { x: 1, y: 0.1, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  velocity: { x: 0, y: 0, z: 0 },
  angularVelocity: { x: 0, y: 0, z: 0 },
};

/** Cache intervals of the previous run's film. */
const COUNT: number = 30;

/** Two tracked spheres over `count` intervals at 120 Hz, one work budget. */
function workload(count: number): IAutoMoviePhysicalSimulationInput.IInput {
  const input: IAutoMoviePhysicalSimulationInput.IInput =
    PhysicalFixtures.input(
      ["a", "b"].map((id: string): IAutoMoviePhysicalSimulationInput.IBody =>
        PhysicalFixtures.body(id, PhysicalFixtures.sphere(), count / 120),
      ),
      count / 120,
    );
  for (const body of input.bodies)
    for (const target of body.targets) target.strength = 1;
  input.substeps = 16;
  input.maximumSteps = 2 * COUNT;
  return input;
}

/** Halve the last body's tracking strength from one interval on. */
function edit(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  step: number,
): IAutoMoviePhysicalSimulationInput.IInput {
  const last: number = input.bodies.length - 1;
  return {
    ...input,
    bodies: input.bodies.map(
      (
        body: IAutoMoviePhysicalSimulationInput.IBody,
        index: number,
      ): IAutoMoviePhysicalSimulationInput.IBody =>
        index !== last
          ? body
          : {
              ...body,
              targets: body.targets.map(
                (
                  target: IAutoMoviePhysicalSimulationInput.ITarget,
                  at: number,
                ): IAutoMoviePhysicalSimulationInput.ITarget =>
                  at < step
                    ? target
                    : { ...target, strength: target.strength / 2 },
              ),
            },
    ),
  };
}

/**
 * A previous run's record written by hand: its input and an empty snapshot
 * every `every` intervals, of which only the steps are read; no world is
 * built.
 */
function previous(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  every: number,
  protocol?: string,
): IAutoMoviePhysicalSimulation {
  const cache: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
    "previous",
    input.rate,
    input.duration,
  );
  for (let step: number = 0; step <= COUNT; step += every) {
    cache.checkpoints[step] = new Uint8Array();
    cache.controllerCheckpoints[step] = {
      contactCount: 0,
      episodes: [],
      active: [],
      softened: [],
    };
    cache.balanceCheckpoints[step] = {};
  }
  if (protocol !== undefined) Reflect.set(cache, "protocol", protocol);
  return {
    input,
    cache,
    recomputedSteps: COUNT,
    tracking: [],
    trackingAt: (): IAutoMoviePhysicalSimulationInput.IDiagnostic[] => [],
  };
}

/** Cached intervals per second, the pin deck's rate. */
const RATE: number = 120;

/** Film seconds the rack is solved over. */
const DURATION: number = 0.5;

/** The resumed snapshot's interval; the bake has 30 at 120 Hz. */
const START: number = 20;

describe("AutoMovieEnginePhysicalSimulation.auditOutcomes", (): void => {
  /**
   * A long episode cannot borrow a later impulse to fulfill an earlier screenplay
   * contact or contradict an earlier deliberate miss.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains that a contact promise or deliberate miss may use only impulse observed inside its own time window.
   * @evidence contracts/development/testing.md#behavioral-verification Audits one contact episode with early and late samples, changing the screenplay action between early contact, early miss and later contact.
   * @evidence contracts/development/testing.md#independent-expectations The episode's later positive impulse cannot satisfy an earlier contact or disprove an earlier miss. Including its actual time gives a satisfied contact.
   */
  test("a long episode cannot borrow a later impulse to fulfill an earlier screenplay contact or contradict an earlier deliberate miss", (): void => {
    const receipt: Receipt = {
      id: "tool-panel",
      source: "solver",
      start: 1,
      end: 3,
      a: { body: "tool", bone: "tip", shape: "tip", material: "solid" },
      b: { body: "panel", bone: "face", shape: "face", material: "solid" },
      point: { x: 0, y: 1, z: 0 },
      normal: { x: 1, y: 0, z: 0 },
      separation: -0.001,
      compression: 0,
      impulse: 2,
      samples: [1, 3].map(
        (seconds: number): NonNullable<Receipt["samples"]>[number] => ({
          start: seconds,
          end: seconds + 1 / 120,
          impulse: seconds === 3 ? 2 : 0,
          point: { x: 0, y: 1, z: 0 },
          normal: { x: 1, y: 0, z: 0 },
          separation: -0.001,
          compression: 0,
        }),
      ),
    };
    const action: IAutoMovieAuditPhysicalOutcomes.IAction = {
      id: "promised-contact",
      time: 1,
      tolerance: 0.1,
      actor: "tool",
      target: "panel",
      actorShapes: ["tip"],
      targetShapes: ["face"],
      expected: "contact",
      source: "solver",
    };
    function inspect(
      promise: IAutoMovieAuditPhysicalOutcomes.IAction,
    ): IAutoMovieAuditPhysicalOutcomes.IFinding[] {
      return AutoMovieEnginePhysicalSimulation.auditOutcomes({
        actions: [promise],
        contacts: [receipt],
        falls: [],
        observedFalls: {},
        missDistance: (): number => 0.001,
        allowUnplanned: (): boolean => true,
      });
    }
    assert.deepEqual(
      inspect(action).map(
        (finding: IAutoMovieAuditPhysicalOutcomes.IFinding): string =>
          finding.kind,
      ),
      ["missed-contact"],
      "future positive impulse does not fulfill an earlier contact",
    );
    assert.deepEqual(
      inspect({ ...action, expected: "miss" }),
      [],
      "later impulse does not contradict the earlier miss",
    );
    assert.deepEqual(
      inspect({ ...action, time: 3 }),
      [],
      "actual in-window impulse fulfills its own contact",
    );
  });

  /**
   * Invalid numeric promises and observations never become a successful audit.
   *
   * Scenarios:
   *
   * 1. A genuine finite floor violation is independently observable.
   * 2. Negative tolerances, missing references and an inconsistent clock refuse.
   * 3. Negative fall tolerances and fall times refuse.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes refusal of invalid promises and observations for floor overlap, fall and material-side policies.
   * @evidence contracts/development/testing.md#behavioral-verification Runs a real falling-sphere audit, changes tolerances, clocks and body references, then audits explicit fall and material overlap cases.
   * @evidence contracts/development/testing.md#independent-expectations A finite floor violation must remain visible. Declared soft depth, rigid geometry and undeformed geometry give distinct outcomes, while negative tolerances and noncausal timing are refused.
   */
  test("invalid numeric promises and observations never become a successful audit", async (): Promise<void> => {
    function fixture(): IAutoMovieMotionAudit.IInput {
      return {
        bodies: [
          {
            id: "solid",
            profile: PhysicalFixtures.sphere(),
            speeds: { root: 1 },
            supports: [
              {
                bone: "root",
                start: 0,
                end: 0,
                point: { x: 0, y: 0.08, z: 0 },
                tolerance: 0.001,
              },
            ],
            floorTolerance: 0.001,
            overlapTolerance: 0.001,
            jointTolerance: 0.001,
          },
        ],
        start: 0,
        end: 0,
        rate: 120,
        floor: 0,
        allowed: (): boolean => false,
        sample: (seconds: number): IAutoMoviePhysicalFrame => ({
          time: seconds,
          bodies: {
            solid: {
              root: {
                position: { x: 0, y: 0.08, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
                velocity: { x: 0, y: 0, z: 0 },
                angularVelocity: { x: 0, y: 0, z: 0 },
              },
            },
          },
        }),
      };
    }
    const baseline: Awaited<ReturnType<typeof Audit.run>> =
      await Audit.run(fixture());
    assert.ok(baseline.success);
    assert.ok(
      baseline.value.findings.some(
        (finding: IAutoMovieMotionAudit.IFinding): boolean =>
          finding.kind === "floor" && finding.actual > 0.019,
      ),
      "finite sphere actually violates the declared floor cap",
    );
    const changes: ((input: IAutoMovieMotionAudit.IInput) => void)[] = [
      (input: IAutoMovieMotionAudit.IInput): void => {
        input.bodies[0]!.overlapTolerance = -1;
      },
      (input: IAutoMovieMotionAudit.IInput): void => {
        input.bodies[0]!.supports[0]!.tolerance = -1;
      },
      (input: IAutoMovieMotionAudit.IInput): void => {
        input.bodies[0]!.supports[0]!.bone = "absent";
      },
      (input: IAutoMovieMotionAudit.IInput): void => {
        const sample: IAutoMovieMotionAudit.IInput["sample"] = input.sample;
        input.sample = (seconds: number): IAutoMoviePhysicalFrame => ({
          ...sample(seconds),
          time: seconds + 0.01,
        });
      },
    ];
    for (const change of changes) {
      const invalid: IAutoMovieMotionAudit.IInput = fixture();
      change(invalid);
      const refused = await Audit.run(invalid);
      assert.ok(!refused.success && refused.value === null);
      assert.ok(refused.errors.length !== 0);
    }
    const interrupted = fixture();
    interrupted.end = 1 / interrupted.rate;
    const sample: IAutoMovieMotionAudit.IInput["sample"] = interrupted.sample;
    interrupted.sample = (seconds: number): IAutoMoviePhysicalFrame => ({
      ...sample(seconds),
      time: seconds === interrupted.start ? seconds : seconds + 0.01,
    });
    const partial = await Audit.run(interrupted);
    assert.ok(!partial.success);
    assert.equal(partial.value?.samples, 1);
    assert.deepEqual(partial.value?.findings, baseline.value.findings.filter(
      ({ time }) => time === interrupted.start,
    ));
    assert.ok(partial.errors[0]!.location!.filmTime! > interrupted.start);
    const promise: IAutoMovieAuditPhysicalOutcomes.IInput = {
      actions: [],
      contacts: [],
      falls: [{ id: "fall", body: "solid", time: 1, tolerance: 0.1 }],
      observedFalls: { solid: 1 },
      missDistance: (): number => 0,
      allowUnplanned: (): boolean => false,
    };
    assert.deepEqual(
      AutoMovieEnginePhysicalSimulation.auditOutcomes(promise),
      [],
      "valid observed fall qualifies",
    );
    assert.throws(
      (): IAutoMovieAuditPhysicalOutcomes.IFinding[] =>
      AutoMovieEnginePhysicalSimulation.auditOutcomes({
        ...promise,
        falls: [{ ...promise.falls[0]!, tolerance: -1 }],
        observedFalls: { solid: 1000 },
      }),
    );
    assert.throws(
      (): IAutoMovieAuditPhysicalOutcomes.IFinding[] =>
      AutoMovieEnginePhysicalSimulation.auditOutcomes({
        ...promise,
        observedFalls: { solid: -1 },
      }),
    );
    const findings: number[] = [];
    for (const scenario of [
      { compliance: 0.001, y: 0.08, account: false },
      { compliance: 0.001, y: 0.08, account: true },
      { compliance: 0, y: 0.08, account: true },
      { compliance: 0.001, y: 0.06, account: true },
    ]) {
      const profile: P = PhysicalFixtures.sphere(0.1, scenario.compliance);
      const result: Awaited<ReturnType<typeof Audit.run>> = await Audit.run({
        bodies: [
          {
            id: "ball",
            profile,
            speeds: {},
            supports: [],
            floorTolerance: 0.001,
            accountForCompression: scenario.account,
            overlapTolerance: 0,
            jointTolerance: 0.001,
          },
        ],
        start: 0,
        end: 0,
        rate: 120,
        floor: 0,
        allowed: (): boolean => false,
        sample: (): IAutoMoviePhysicalFrame => ({
          time: 0,
          bodies: {
            ball: {
              root: {
                position: { x: 0, y: scenario.y, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
                velocity: { x: 0, y: 0, z: 0 },
                angularVelocity: { x: 0, y: 0, z: 0 },
              },
            },
          },
        }),
      });
      assert.ok(result.success);
      findings.push(
        result.value.findings.filter(
          (finding: IAutoMovieMotionAudit.IFinding): boolean =>
            finding.kind === "floor",
        ).length,
      );
    }
    assert.deepEqual(
      findings,
      [1, 0, 1, 1],
      "undeformed, declared soft core, rigid, exceeded soft cap",
    );
    const pairCases = [
      [0.02, true, true, false, false],
      [0.02, true, true, true, false],
      [0.02, true, true, false, true],
      [0.05, true, true, true, false],
      [0.05, true, true, true, true],
      [0.07, true, true, true, true],
      [0.02, false, true, true, false],
      [0.02, false, true, false, true],
      [0.02, false, false, true, true],
    ] as const;
    const pairFindings: number[] = [];
    for (const [depth, softA, softB, accountA, accountB] of pairCases) {
      const bodies: IAutoMovieMotionAudit.IBody[] = ["a", "b"].map(
        (id: string, index: number): IAutoMovieMotionAudit.IBody => ({
          id,
          profile: PhysicalFixtures.sphere(
            0.1,
            (index === 0 ? softA : softB) ? 0.001 : 0,
          ),
          speeds: {},
          supports: [],
          floorTolerance: 0.001,
          overlapTolerance: 0.001,
          jointTolerance: 0.001,
          accountForCompression: index === 0 ? accountA : accountB,
        }),
      );
      const result: Awaited<ReturnType<typeof Audit.run>> = await Audit.run({
        bodies,
        start: 0,
        end: 0,
        rate: 120,
        floor: -10,
        allowed: (): boolean => false,
        sample: (): IAutoMoviePhysicalFrame => ({
          time: 0,
          bodies: Object.fromEntries(
            bodies.map(
              (
                body: IAutoMovieMotionAudit.IBody,
                index: number,
              ): [string, Record<string, IAutoMoviePhysicalSegmentState>] => [
                body.id,
                {
                  root: {
                    position: { x: index * (0.2 - depth), y: 1, z: 0 },
                    rotation: { x: 0, y: 0, z: 0, w: 1 },
                    velocity: { x: 0, y: 0, z: 0 },
                    angularVelocity: { x: 0, y: 0, z: 0 },
                  },
                },
              ],
            ),
          ),
        }),
      });
      assert.ok(result.success);
      pairFindings.push(
        result.value.findings.filter(
          (finding: IAutoMovieMotionAudit.IFinding): boolean =>
            finding.kind === "overlap",
        ).length,
      );
    }
    assert.deepEqual(
      pairFindings,
      pairCases.map(([depth, softA, softB, accountA, accountB]) =>
        Number(
          depth >
            0.001 +
              0.03 * (Number(softA && accountA) + Number(softB && accountB)),
        ),
      ),
      "every explicit material-side overlap policy",
    );
  });
});

describe("AutoMovieEnginePhysicalSimulation.captureCheckpoint", (): void => {
  /**
   * A captured checkpoint restores the run as it stood when it was captured,
   * whatever the run did after
   * (`AutoMovieEnginePhysicalSimulation.captureCheckpoint`, then
   * `restorePhysicalSimulationCheckpoint`).
   *
   * A hand-written run of one body at 120 Hz: one contact episode ends before
   * step 10, a second opens after it and is still open at step 20, and the
   * ownership ledger, recovery state, softened tracking and the binding's release
   * set, recovery plan, settled pose and stillness count change between the
   * steps. After step 20 the open episode gains samples and ends later, a third
   * episode opens, ownership and recovery change again and the binding's plan,
   * release set, settled pose and stillness count move.
   *
   * Scenarios:
   *
   * 1. Restoring the checkpoint captured at step 10, with no episode open, gives the
   *    contacts, ownership and recovery state as they stood at step 10.
   * 2. Restoring the one captured at 20, mid-episode, gives them as they stood at
   *    20: the open episode with its end and its samples at 20 only.
   * 3. The controller record restored at 20 holds the open pair, the softened
   *    tracking, the release set, the recovery plan, the settled pose and the
   *    stillness count as they stood at 20.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines what a captured checkpoint owns before and inside a contact episode while later simulation state changes.
   * @evidence contracts/development/testing.md#behavioral-verification Captures typed runs at intervals 10 and 20, grows the open episode and changes ownership, recovery and binding state, then restores both.
   * @evidence contracts/development/testing.md#independent-expectations The declared timeline fixes which receipts and samples exist at each capture. Open-pair, tracking, release and recovery values must match the interval-20 fixture.
   */
  test("a captured checkpoint restores the run as it stood when it was captured, whatever the run did after (`AutoMovieEnginePhysicalSimulation.captureCheckpoint`, then `restorePhysicalSimulationCheckpoint`)", (): void => {
    const input: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input([], 0.25);
    const cache: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
      "previous",
      input.rate,
      input.duration,
    );
    for (let step: number = 0; step <= 30; step++)
      cache.frames.push({ time: step / input.rate, bodies: {} });
    const world: AutoMovieEngineXpbdWorld = new AutoMovieEngineXpbdWorld(
      input.gravity,
    );
    // A balance plan told apart by its step alone.
    function plan(
      step: number,
    ): IAutoMovieEnginePhysicalBinding.IPlannedRecovery {
      return {
        step,
        revision: 0,
        start: 0,
        from: {},
        targets: {},
        rootDrop: 0,
        residuals: {},
        fromRootDrop: 0,
      };
    }
    const segment = world.createBody(true, HELD);
    const bound: IAutoMovieEnginePhysicalSimulationCheckpointCapture["bound"] = {
      ids: ["ball", "rock", "other"],
      bones: [["root"], [], []],
      segments: [[segment], [], []],
      released: [],
      contactReleaseOrder: [],
      planned: [
        AutoMovieEnginePhysicalTargetInterval.prepare(plan(10), input.rate),
      ],
      supportPlanned: [],
      contactTargets: [],
      handoffs: [],
      settled: [],
      still: [],
    };
    const active: IAutoMovieContactReceipt[] = [];
    function capture(step: number): void {
      return AutoMovieEnginePhysicalSimulation.captureCheckpoint({
        cache,
        world,
        bound,
        active,
        step,
      });
    }
    function state(): string {
      return JSON.stringify({
        contacts: cache.contacts,
        ownership: cache.ownership,
        recovery: cache.recovery,
      });
    }

    // Up to step 10: one episode that has ended, nothing open.
    cache.contacts.push(receipt("ended", [2, 5]));
    cache.ownership.push({
      body: "ball",
      bone: "root",
      time: 0,
      kind: "dynamic",
    });
    cache.recovery.ball = { last: "supported", steps: [], offsets: {} };
    capture(10);
    const ten: string = state();

    // Up to step 20: a second episode opens and stays open.
    const open: IAutoMovieContactReceipt = receipt("open", [12, 20]);
    cache.contacts.push(open);
    active.push(open);
    segment.softened = 0.3;
    bound.released[0] = true;
    bound.planned[0] = AutoMovieEnginePhysicalTargetInterval.prepare(
      plan(20),
      input.rate,
    );
    bound.settled[1] = { root: structuredClone(HELD) };
    bound.still[0] = 3;
    cache.ownership.push({
      body: "ball",
      bone: "root",
      time: 0.15,
      kind: "return",
    });
    cache.recovery.ball.offsets = { root: { x: 0.1, y: 0, z: 0 } };
    capture(20);
    const twenty: string = state();

    // After step 20, as later steps would.
    open.samples!.push(sample(24), sample(28));
    open.end = 28 / 120;
    cache.contacts.push(receipt("later", [26]));
    cache.ownership.push({
      body: "ball",
      bone: "root",
      time: 0.2,
      kind: "authored",
    });
    cache.recovery.ball.last = "recovery";
    cache.recovery.ball.offsets.root!.x = 0.5;
    bound.planned[0] = AutoMovieEnginePhysicalTargetInterval.prepare(
      plan(99),
      input.rate,
    );
    bound.settled[1]!.root!.position.x = 7;
    bound.still[0] = 9;
    bound.released[2] = true;
    segment.softened = 0.9;

    const run: IAutoMoviePhysicalSimulation = {
      input,
      cache,
      recomputedSteps: 30,
      tracking: [],
      trackingAt: (): IAutoMoviePhysicalSimulationInput.IDiagnostic[] => [],
    };
    function restore(start: number): AutoMovieEnginePhysicsCache {
      const restored: AutoMovieEnginePhysicsCache =
        new AutoMovieEnginePhysicsCache("previous", input.rate, input.duration);
      AutoMovieEnginePhysicalSimulation.restoreCheckpoint(
        input,
        run,
        restored,
        start,
        [],
      );
      return restored;
    }
    const atTen: AutoMovieEnginePhysicsCache = restore(10);
    const atTwenty: AutoMovieEnginePhysicsCache = restore(20);
    const record: IAutoMoviePhysicalControllerCheckpoint =
      atTwenty.controllerCheckpoints[20]!;
    assert.deepEqual(
      {
        ten: JSON.stringify({
          contacts: atTen.contacts,
          ownership: atTen.ownership,
          recovery: atTen.recovery,
        }),
        twenty: JSON.stringify({
          contacts: atTwenty.contacts,
          ownership: atTwenty.ownership,
          recovery: atTwenty.recovery,
        }),
        record: JSON.stringify({
          active: record.active,
          softened: record.softened,
          released: record.released,
          balanceTargets: record.balanceTargets,
          settled: record.settled,
          still: record.still,
        }),
      },
      {
        ten,
        twenty,
        record: JSON.stringify({
          active: [
            [
              JSON.stringify([JSON.stringify(open.a), JSON.stringify(open.b)]),
              "open",
            ],
          ],
          softened: [["ball/root", 0.3]],
          released: ["ball"],
          balanceTargets: { ball: plan(20) },
          settled: { rock: { root: HELD } },
          still: [["ball", 3]],
        }),
      },
      "a restored capture is the run as it stood",
    );
  });
});

describe("AutoMovieEnginePhysicalSimulation.checkpoint", (): void => {
  /**
   * `checkpointPhysicalSimulation` chooses where an edited run resumes: the last
   * snapshot strictly before the first interval whose sampled input changed, and
   * interval 0 for anything that changes the whole run.
   *
   * Scenarios, two bodies over 30 intervals at 120 Hz, the edit halving the last
   * body's tracking strength from one interval on:
   *
   * 1. With no previous run, a stale cache protocol or a changed substep count it
   *    starts at 0.
   * 2. With snapshots every 10 intervals an edit at 25 resumes from 20, one at 20
   *    from 10, the snapshot at 20 already holding it, and one at 0 from 0.
   * 3. With a snapshot at every interval an edit at 25 resumes from 24, and so does
   *    a push stated at 25.
   * 4. A film twice as long over the same first 30 intervals resumes from 30.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States checkpoint selection before the first edited interval, plus restart when identity or substeps change.
   * @evidence contracts/development/testing.md#behavioral-verification Edits one body's tracking strength and adds a push at known ticks in a 30-interval fixture with cadence 10 or 1.
   * @evidence contracts/development/testing.md#independent-expectations With cadence 10, edits at 25, 20 and 0 resume at 20, 10 and 0. Cadence 1 resumes at 24, and a pure extension reuses the unchanged prefix through 30.
   */
  test("`checkpointPhysicalSimulation` chooses where an edited run resumes", (): void => {
    const original: IAutoMoviePhysicalSimulationInput.IInput = workload(COUNT);
    const tens: IAutoMoviePhysicalSimulation = previous(original, 10);
    const every: IAutoMoviePhysicalSimulation = previous(original, 1);
    const stale: IAutoMoviePhysicalSimulation = previous(
      original,
      10,
      "automovie.physical-cache.v0",
    );
    const pushed: IAutoMoviePhysicalSimulationInput.IInput = {
      ...original,
      impulses: [
        {
          step: 25,
          body: "b",
          bone: "root",
          point: { x: 0, y: 1, z: 0 },
          impulse: { x: 1, y: 0, z: 0 },
        },
      ],
    };
    assert.deepEqual(
      [
        AutoMovieEnginePhysicalSimulation.checkpoint(edit(original, 25)),
        AutoMovieEnginePhysicalSimulation.checkpoint(edit(original, 25), stale),
        AutoMovieEnginePhysicalSimulation.checkpoint(
          { ...edit(original, 25), substeps: 8 },
          tens,
        ),
        AutoMovieEnginePhysicalSimulation.checkpoint(edit(original, 25), tens),
        AutoMovieEnginePhysicalSimulation.checkpoint(edit(original, 20), tens),
        AutoMovieEnginePhysicalSimulation.checkpoint(edit(original, 0), tens),
        AutoMovieEnginePhysicalSimulation.checkpoint(edit(original, 25), every),
        AutoMovieEnginePhysicalSimulation.checkpoint(pushed, every),
        AutoMovieEnginePhysicalSimulation.checkpoint(workload(2 * COUNT), tens),
      ],
      [0, 0, 0, 20, 10, 0, 24, 24, COUNT],
      "the resume interval",
    );
  });
});

describe("AutoMovieEnginePhysicalSimulation.resolvePerformanceMode", (): void => {
  /**
   * `resolvePhysicalPerformanceMode` takes the body's mode over the scene's and
   * refuses an invalid exaggeration.
   *
   * Scenarios:
   *
   * 1. With no body override the scene mode is returned as a copy.
   * 2. A body override wins over the scene.
   * 3. An exaggerated mode with a zero impulse, a negative gravity or a blank reason
   *    is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines body override precedence, a copied scene fallback and validation of exaggerated modes.
   * @evidence contracts/development/testing.md#behavioral-verification Resolves typed scene and body policies and submits zero impulse, negative gravity and a blank exaggeration reason.
   * @evidence contracts/development/testing.md#independent-expectations The actual body policy wins whenever supplied. A scene fallback has equal fields with distinct identity, while all three malformed policies must fail.
   */
  test("`resolvePhysicalPerformanceMode` takes the body's mode over the scene's and refuses an invalid exaggeration", (): void => {
    const scene: IAutoMoviePerformanceMode = { kind: "simulated" };
    const resolved = requirePhysicalSimulationFixture(
      AutoMovieEnginePhysicalSimulation.resolvePerformanceMode(scene),
    );
    assert.deepEqual(resolved, scene, "scene");
    assert.ok(resolved !== scene, "copy");
    assert.deepEqual(
      requirePhysicalSimulationFixture(AutoMovieEnginePhysicalSimulation.resolvePerformanceMode(scene, {
        kind: "kinematic",
      })),
      { kind: "kinematic" },
      "body wins",
    );
    function exaggerated(
      impulse: number,
      gravity: number,
      reason: string,
    ): IAutoMoviePerformanceMode {
      return {
        kind: "exaggerated",
        impulse,
        compliance: 1,
        gravity,
        reason,
      };
    }
    assert.deepEqual(
      requirePhysicalSimulationFixture(AutoMovieEnginePhysicalSimulation.resolvePerformanceMode(
        exaggerated(2, 0, "comic"),
      )),
      exaggerated(2, 0, "comic"),
      "valid",
    );
    for (const input of [exaggerated(0, 1, "comic"), exaggerated(1, -1, "comic"), exaggerated(1, 1, "  ")]) {
      const attempt = AutoMovieEnginePhysicalSimulation.resolvePerformanceMode(input);
      assert(!attempt.success);
      assert.equal(attempt.value, null);
      assert.equal(attempt.errors[0]!.kind, "settings");
      assert.deepEqual(attempt.errors[0]!.value, input);
    }
  });
});

describe("AutoMovieEnginePhysicalSimulation.compute", (): void => {
  /**
   * A body's `releaseOnContact` hands the whole body to the solver on positive
   * solver contact with the named shapes, irreversibly, and a return the receiver
   * blocks is refused rather than passed through it.
   *
   * Scenarios, 0.5 s at 120 Hz and 8 substeps:
   *
   * 1. A kinematic striker sweeping into the moving pair's child within the release
   *    window leaves the pair's root `dynamic` at 0.5 s; the same sweep 3 m up, a
   *    miss, leaves it `authored`.
   * 2. A ball returning toward a kinematic sphere in its way is refused with
   *    "Physical return intersects receiver".
   *
   * @evidence contracts/development/common.md#meaningful-documentation States that positive contact with the named receiver releases the whole body and that a blocked return fails.
   * @evidence contracts/development/testing.md#behavioral-verification Solves a kinematic strike and an otherwise identical sweep 3 m higher, then advances a separate sphere toward a blocking receiver.
   * @evidence contracts/development/testing.md#independent-expectations The actual child strike makes the root dynamic at 0.5 s, the miss leaves it authored, and the blocked return identifies receiver intersection.
   */
  test("a body's `releaseOnContact` hands the whole body to the solver on positive solver contact with the named shapes, irreversibly, and a return the receiver blocks is refused rather than passed through it", async (): Promise<void> => {
    // 1. A hit and a miss.
    async function owner(miss: boolean): Promise<string> {
      const receiving: IAutoMoviePhysicalSimulationInput.IBody =
        physicalMovingPair(0.5);
      for (const [step, target] of receiving.targets.entries())
        target.dynamicSegments = step < 30 ? ["child"] : [];
      receiving.releaseOnContact = {
        start: 0.05,
        end: 0.3,
        shapes: ["child-surface"],
        otherBody: "striker",
        otherShapes: ["surface"],
      };
      const striker: IAutoMoviePhysicalSimulationInput.IBody =
        PhysicalFixtures.body("striker", PhysicalFixtures.sphere(), 0.5);
      striker.mode = { kind: "kinematic" };
      for (const [step, target] of striker.targets.entries()) {
        const at: IAutoMovieRigidTransform["position"] =
          receiving.targets[step]!.segments.child!.position;
        target.segments.root!.position = {
          x: at.x,
          y: miss ? 3 : at.y,
          z: at.z - 0.4 + (2 * step) / 120,
        };
      }
      const scene: IAutoMoviePhysicalSimulationInput.IInput =
        PhysicalFixtures.input([receiving, striker], 0.5);
      scene.substeps = 8;
      const run: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(scene));
      return run.cache.ownershipAt(receiving.id, "root", 0.5);
    }
    assert.deepEqual(
      [await owner(false), await owner(true)],
      ["dynamic", "authored"],
      "only positive contact releases",
    );

    // 2. A blocked return.
    const ball: IAutoMoviePhysicalSimulationInput.IBody = PhysicalFixtures.body(
      "returning",
      PhysicalFixtures.sphere(),
      0.6,
    );
    for (const [step, target] of ball.targets.entries()) {
      target.dynamicSegments = step <= 24 ? ["root"] : [];
      target.segments.root!.position.x = (2 * step) / 120;
    }
    const obstacle: IAutoMoviePhysicalSimulationInput.IBody =
      PhysicalFixtures.body("obstacle", PhysicalFixtures.sphere(), 0.6);
    obstacle.mode = { kind: "kinematic" };
    for (const target of obstacle.targets)
      target.segments.root!.position.x = 0.55;
    const blocked: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input([ball, obstacle], 0.6);
    blocked.substeps = 8;
    blocked.impulses.push({
      step: 10,
      body: ball.id,
      bone: "root",
      impulse: { x: -2, y: 0, z: 0 },
      point: { x: 0.15, y: 1, z: 0 },
    });
    const refused = await Simulation.compute(blocked);
    assert(!refused.success, "a blocked return is refused");
    assert.equal(refused.errors[0]!.kind, "return-contact");
    assert.equal(refused.errors[0]!.location?.subject, ball.id);
    assert(refused.value !== null);
    assert(refused.value.end < refused.errors[0]!.location!.filmTime!);
  });

  /**
   * `AutoMovieEnginePhysicalSimulation.compute` solves a minimal pin rack, one
   * ball striking one pin head-on in free space, and
   * `AutoMovieEnginePhysicalPlayback` replays the solve from its archive.
   *
   * Fixture: no gravity; a 1 kg sphere of radius 0.1 m at the origin moving +z at
   * V = 2 m/s (its first target one interval ahead), and a 1 kg cube of half
   * extent 0.05 m at rest at z = 0.5. The gap 0.5 - 0.1 - 0.05 = 0.35 m closes at
   * t0 = 0.35 / 2 = 0.175 s. With no external force the total linear momentum
   * stays m V = 2 kg m/s; a central hit along z leaves x and y at rest.
   *
   * Scenarios:
   *
   * 1. The ball starts at V, and the pin stands on its spot, at rest, at 0.1 s.
   * 2. The first ball-pin solver contact with positive impulse falls within two
   *    intervals of t0.
   * 3. At the end the momentum along z is m V within 2 percent; the pin moves faster
   *    than the ball, the ball no faster than V, and neither drifts off the z
   *    axis by more than 1e-6 m.
   * 4. The archive, decoded under the solve's identity and budgets, reads every body
   *    at the end, the start, the contact and the midpoint (out of time order)
   *    exactly as the live cache does.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Documents first contact and momentum of a free-space ball and pin, and playback archive reads across the solve clock.
   * @evidence contracts/development/testing.md#behavioral-verification Solves the two-body system, reads positive solver contacts, and decodes its real archive for out-of-order replay against the live cache.
   * @evidence contracts/development/testing.md#independent-expectations A 0.35 m gap at 2 m/s closes at 0.175 s. No external force fixes total z momentum at 2 kg·m/s and symmetry forbids transverse drift beyond the stated tolerance.
   */
  test("`AutoMovieEnginePhysicalSimulation.compute` solves a minimal pin rack, one ball striking one pin head-on in free space, and `AutoMovieEnginePhysicalPlayback` replays the solve from its archive", async (): Promise<void> => {
    const material: IAutoMoviePhysicalMaterial = {
      id: "fixture",
      friction: 0.3,
      restitution: 0.1,
      compliance: 0,
      damping: 0,
    };
    const origin: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    function profile(
      id: string,
      shape: IAutoMoviePhysicalShape,
      inertia: number,
    ): IAutoMoviePhysicalProfile {
      return {
        id,
        mass: 1,
        centerOfMass: { x: 0, y: 0, z: 0 },
        materials: [material],
        provenance: "Authored unit-mass test body.",
        joints: [],
        segments: [
          {
            bone: "root",
            mass: 1,
            neutral: origin,
            centerOfMass: { x: 0, y: 0, z: 0 },
            inertia: { x: inertia, y: inertia, z: inertia },
            inertiaRotation: origin.rotation,
            shapes: [shape],
          },
        ],
      };
    }
    const steps: number = DURATION * RATE;
    function body(
      id: string,
      shape: IAutoMoviePhysicalShape,
      inertia: number,
      at: IAutoMovieVector3,
      speed: number,
    ): IAutoMoviePhysicalSimulationInput.IBody {
      function target(z: number): IAutoMoviePhysicalSimulationInput.ITarget {
        return {
          strength: 0,
          dynamicSegments: ["root"],
          segments: { root: { ...origin, position: { ...at, z } } },
        };
      }
      return {
        id,
        profile: profile(id, shape, inertia),
        mode: { kind: "simulated" },
        targets: Array.from(
          { length: steps + 1 },
          (_: unknown, i: number): IAutoMoviePhysicalSimulationInput.ITarget =>
            target(i === 1 ? at.z + speed / RATE : at.z),
        ),
        rootStiffness: 0,
        rootDamping: 0,
        maximumRootForce: 0,
        complianceDuration: 0,
        complianceStrength: 0,
      };
    }
    const V: number = 2;
    const pinAt: IAutoMovieVector3 = { x: 0, y: 0, z: 0.5 };
    const input: IAutoMoviePhysicalSimulationInput.IInput = {
      duration: DURATION,
      rate: RATE,
      substeps: 4,
      gravity: { x: 0, y: 0, z: 0 },
      floor: -100,
      floorBounds: { min: { x: -1, z: -1 }, max: { x: 1, z: 2 }, thickness: 1 },
      bodies: [
        body(
          "ball",
          {
            id: "ball",
            material: "fixture",
            transform: origin,
            kind: "sphere",
            radius: 0.1,
          },
          (2 / 5) * 0.1 ** 2,
          origin.position,
          V,
        ),
        body(
          "pin",
          {
            id: "pin",
            material: "fixture",
            transform: origin,
            kind: "box",
            halfExtents: { x: 0.05, y: 0.05, z: 0.05 },
          },
          (2 / 3) * 0.05 ** 2,
          pinAt,
          0,
        ),
      ],
      impulses: [],
      checkpointEvery: RATE,
      yieldEvery: RATE,
      maximumSteps: steps,
      maximumSegments: 2,
    };
    const solved: IAutoMoviePhysicalSimulation =
      requirePhysicalSimulationFixture(await AutoMovieEnginePhysicalSimulation.compute(input));
    const cache: IAutoMoviePhysicalSimulation["cache"] = solved.cache;
    function root(frame: IAutoMoviePhysicalFrame, id: string) {
      return frame.bodies[id]!.root!;
    }

    // 1.
    assert.ok(
      Math.abs(root(cache.at(0), "ball").velocity.z - V) <= 1e-5,
      "ball starts at V",
    );
    const early = root(cache.at(0.1), "pin");
    assert.ok(
      Math.hypot(
          early.position.x - pinAt.x,
          early.position.y - pinAt.y,
          early.position.z - pinAt.z,
        ) <= 1e-6 &&
          Math.hypot(early.velocity.x, early.velocity.y, early.velocity.z) <= 1e-6,
      "pin at rest before contact",
    );

    // 2.
    const contacts: number[] = cache.contacts
      .filter(
        (c: (typeof cache.contacts)[number]): boolean =>
          c.source === "solver" &&
          (c.impulse ?? 0) > 0 &&
          [c.a.body, c.b.body].includes("ball") &&
          [c.a.body, c.b.body].includes("pin"),
      )
      .map((c: (typeof cache.contacts)[number]): number => c.start);
    const first: number = Math.min(...contacts);
    assert.ok(
      Math.abs(first - 0.175) <= 2 / RATE,
      `first contact ${first} near 0.175`,
    );

    // 3.
    const ball = root(cache.at(DURATION), "ball");
    const pin = root(cache.at(DURATION), "pin");
    assert.ok(
      Math.abs(ball.velocity.z + pin.velocity.z - V) <= 0.02 * V,
      "momentum kept",
    );
    assert.ok(
      pin.velocity.z > ball.velocity.z && ball.velocity.z <= V,
      "pin outruns the ball",
    );
    assert.ok(
      [ball, pin].every(
        (s: typeof ball): boolean =>
          Math.abs(s.position.x) <= 1e-6 && Math.abs(s.position.y) <= 1e-6,
      ),
      "on the axis",
    );

    // 4.
    const bytes: number = 1 << 24;
    const encoded = await AutoMovieEnginePhysicalPlayback.encode(cache, bytes);
    assert(encoded.success);
    const decoded = await AutoMovieEnginePhysicalPlayback.decode(
        encoded.value,
        cache.identity,
        { maximumBytes: bytes, maximumFrames: steps + 1, maximumSegments: 2 },
      );
    assert(decoded.success);
    const playback: IAutoMoviePhysicalPlayback = decoded.value;
    for (const seconds of [DURATION, 0, first, DURATION / 2])
      assert.deepEqual(
        JSON.stringify(playback.at(seconds).bodies),
        JSON.stringify(cache.at(seconds).bodies),
        `archive at ${seconds}`,
      );
  });
});

describe("AutoMovieEnginePhysicalSimulation.restoreCheckpoint", (): void => {
  /**
   * A resume restores each causal ledger as the bake held it at its snapshot, so
   * the resumed run's contacts and records equal a fresh bake's
   * (`restorePhysicalSimulationCheckpoint`).
   *
   * The previous bake holds snapshots every 10 intervals and, past interval 20,
   * one contact episode that ended before it, one open across it that later grew,
   * one that began after it, and a support wrench, a tracking diagnostic and an
   * ownership change on either side of it.
   *
   * Scenarios:
   *
   * 1. Resuming at 20 keeps the snapshots, controller and balance checkpoints up to
   *    20, copied; the recovery state is the one checkpointed at 20.
   * 2. The ended episode is kept as it is; the open one is its checkpointed receipt
   *    with its samples up to 20; the later one is dropped.
   * 3. Support wrenches and diagnostics up to 20 / 120 s and the ownership changes
   *    the checkpoint counted are kept, the later ones dropped.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the snapshot-bounded prefix of the controller, recovery, contacts, support forces, diagnostics and ownership ledgers.
   * @evidence contracts/development/testing.md#behavioral-verification Restores a typed checkpoint at interval 20 from a longer bake with closed, open and later episodes plus receipts on both sides of the cut.
   * @evidence contracts/development/testing.md#independent-expectations The closed episode remains whole, the open episode keeps only its captured samples and the later episode is absent. Time 20/120 and the captured ownership count set the other cuts.
   */
  test("a resume restores each causal ledger as the bake held it at its snapshot, so the resumed run's contacts and records equal a fresh bake's (`restorePhysicalSimulationCheckpoint`)", (): void => {
    const input: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input([], 0.25);
    const previous: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
      "previous",
      input.rate,
      input.duration,
    );
    for (let step: number = 0; step <= 30; step++)
      previous.frames.push({ time: step / input.rate, bodies: {} });
    for (const step of [0, 10, 20, 30]) {
      previous.checkpoints[step] =
        step === START
          ? new AutoMovieEngineXpbdWorld(input.gravity).takeSnapshot()
          : new Uint8Array([step]);
      if (step === 0) continue;
      previous.balanceCheckpoints[step] = {
        ball: {
          last: "supported",
          steps: [],
          offsets: { root: { x: step, y: 0, z: 0 } },
        },
      };
    }
    function sample(
      seconds: number,
    ): NonNullable<IAutoMovieContactReceipt["samples"]>[number] {
      return {
        start: seconds,
        end: seconds + 1 / input.rate,
        impulse: seconds,
        point: { x: 0, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
        separation: 0,
        compression: 0,
      };
    }
    function receipt(
      id: string,
      seconds: number,
      end: number,
    ): Omit<IAutoMovieContactReceipt, "samples"> {
      return {
        id,
        source: "solver",
        start: seconds,
        end,
        a: { body: "floor", bone: "floor", shape: "floor", material: "floor" },
        b: { body: "ball", bone: "root", shape: "surface", material: "solid" },
        point: { x: 0, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
        impulse: end,
        separation: 0,
        compression: 0,
      };
    }
    const ended: IAutoMovieContactReceipt = {
      ...receipt("ended", 1 / 120, 5 / 120),
      samples: [sample(1 / 120), sample(5 / 120)],
    };
    // At interval 20 the open episode had two samples and ended at 20 / 120 s.
    const open: Omit<IAutoMovieContactReceipt, "samples"> = receipt(
      "open",
      12 / 120,
      20 / 120,
    );
    const grown: IAutoMovieContactReceipt = {
      ...open,
      end: 28 / 120,
      impulse: 28 / 120,
      samples: [12, 20, 24, 28].map((step: number) => sample(step / 120)),
    };
    const later: IAutoMovieContactReceipt = {
      ...receipt("later", 22 / 120, 22 / 120),
      samples: [sample(22 / 120)],
    };
    previous.contacts.push(ended, grown, later);
    for (const step of [10, 20, 30])
      previous.controllerCheckpoints[step] = {
        contactCount: step === START ? 2 : step === 10 ? 1 : 3,
        episodes: step === START ? [{ receipt: open, sampleCount: 2 }] : [],
        active: [],
        softened: [],
        ownershipCount: step === START ? 1 : 2,
      };
    previous.ownership.push(
      { body: "ball", bone: "root", time: 0, kind: "dynamic" },
      { body: "ball", bone: "root", time: 25 / 120, kind: "authored" },
    );
    function wrench(
      seconds: number,
    ): AutoMovieEnginePhysicsCache["supportWrenches"][number] {
      return {
        body: "ball",
        time: seconds,
        origin: { x: 0, y: 1, z: 0 },
        requested: {
          force: { x: 0, y: seconds, z: 0 },
          torque: { x: 0, y: 0, z: 0 },
        },
        allocated: {
          force: { x: 0, y: seconds, z: 0 },
          torque: { x: 0, y: 0, z: 0 },
        },
        residual: { force: { x: 0, y: 0, z: 0 }, torque: { x: 0, y: 0, z: 0 } },
        pointCount: 1,
      };
    }
    previous.supportWrenches.push(wrench(START / 120), wrench(21 / 120));
    function diagnostic(
      seconds: number,
    ): IAutoMoviePhysicalSimulationInput.IDiagnostic {
      return {
        time: seconds,
        body: "ball",
        joint: "root",
        error: seconds,
        saturated: [],
      };
    }
    const run: IAutoMoviePhysicalSimulation = {
      input,
      cache: previous,
      recomputedSteps: 30,
      tracking: [diagnostic(START / 120), diagnostic(25 / 120)],
      trackingAt: (): IAutoMoviePhysicalSimulationInput.IDiagnostic[] => [],
    };

    const cache: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
      "previous",
      input.rate,
      input.duration,
    );
    const diagnostics: IAutoMoviePhysicalSimulationInput.IDiagnostic[] = [];
    AutoMovieEnginePhysicalSimulation.restoreCheckpoint(
      input,
      run,
      cache,
      START,
      diagnostics,
    );
    function occupied(records: readonly unknown[]): number[] {
      return records.flatMap((record, step) =>
        record === undefined ? [] : [step],
      );
    }
    assert.deepEqual(
      JSON.stringify({
        checkpoints: occupied(cache.checkpoints),
        copied: cache.checkpoints.every(
          (bytes, step): boolean => bytes !== previous.checkpoints[step],
        ),
        controller: occupied(cache.controllerCheckpoints),
        balance: occupied(cache.balanceCheckpoints),
        recovery: cache.recovery.ball?.offsets.root?.x ?? null,
        detached:
          cache.recovery.ball !== previous.balanceCheckpoints[START]!.ball,
        contacts: cache.contacts.map((contact: IAutoMovieContactReceipt) => ({
          id: contact.id,
          kept: contact === ended,
          endSeconds: contact.end,
          samples: contact.samples!.map((s): number => s.start),
        })),
        wrenches: cache.supportWrenches.map((entry): number => entry.time),
        diagnostics: diagnostics.map((entry): number => entry.time),
        ownership: cache.ownership.map((entry): number => entry.time),
      }),
      JSON.stringify({
        checkpoints: [0, 10, 20],
        copied: true,
        controller: [10, 20],
        balance: [10, 20],
        recovery: START,
        detached: true,
        contacts: [
          {
            id: "ended",
            kept: true,
            endSeconds: 5 / 120,
            samples: [1 / 120, 5 / 120],
          },
          {
            id: "open",
            kept: false,
            endSeconds: 20 / 120,
            samples: [12 / 120, 20 / 120],
          },
        ],
        wrenches: [START / 120],
        diagnostics: [START / 120],
        ownership: [0],
      }),
      "the restored ledgers",
    );
  });

  /**
   * Checkpoint-prefix copying has no call-argument ceiling and finishes before
   * the solver world is rebuilt.
   *
   * Scenarios:
   *
   * 1. A 200001-frame prefix restores its complete ordered frame references and an
   *    independent solver world.
   * 2. A failing controller clone is reported before a deliberately unusable
   *    snapshot can be restored.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States that a very large ordered frame prefix is restored before building the independent solver world.
   * @evidence contracts/development/testing.md#behavioral-verification Restores a real snapshot with 200001 frame references and triggers a controller clone failure on a deliberately unusable solver snapshot.
   * @evidence contracts/development/testing.md#independent-expectations The fixture determines complete ordered reference identity and a separate world. The exact controller failure takes precedence over the unusable snapshot.
   */
  test("checkpoint-prefix copying has no call-argument ceiling and finishes before the solver world is rebuilt", async (): Promise<void> => {
    const start: number = 200000;
    const input: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input([], start + 1);
    input.rate = 1;
    const original: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
      "prefix",
      1,
      start + 1,
    );
    for (let index: number = 0; index <= start; index++)
      original.frames.push({ time: index, bodies: {} });
    const control: IAutoMoviePhysicalControllerCheckpoint = {
      contactCount: 0,
      episodes: [],
      active: [],
      softened: [],
      ownershipCount: 0,
    };
    original.controllerCheckpoints[start] = control;
    // One marked body tells the checkpoint's world from a fresh empty one.
    const native: AutoMovieEngineXpbdWorld = new AutoMovieEngineXpbdWorld(
      input.gravity,
    );
    native.createBody(false, {
      position: { x: 7, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    });
    original.checkpoints[start] = native.takeSnapshot();
    const previous: IAutoMoviePhysicalSimulation = {
      input,
      cache: original,
      recomputedSteps: start,
      tracking: [],
      trackingAt: (): IAutoMoviePhysicalSimulationInput.IDiagnostic[] => [],
    };
    const copied: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
      "prefix",
      1,
      start + 1,
    );
    const restored: AutoMovieEngineXpbdWorld = AutoMovieEnginePhysicalSimulation.restoreCheckpoint(
      input,
      previous,
      copied,
      start,
      [],
    );
    const first: IAutoMoviePhysicalFrame | undefined = copied.frames[0];
    assert.ok(
      copied.frames.length === start + 1 &&
        first === original.frames[0] &&
        copied.frames[start] === original.frames[start],
      "the complete borrowed prefix survives restoration",
    );
    assert.ok(
      restored.bodies.length === 1 &&
        restored.bodies[0]!.translation().x === 7 &&
        restored !== native,
      "the restored world is the checkpoint's world",
    );
    const failure: Error = new Error("caller checkpoint clone failed");
    original.controllerCheckpoints[start] = {
      contactCount: 0,
      active: [],
      softened: [],
      /**
       * Deliberate caller-state copy failure, before any snapshot should be
       * restored.
       */
      get episodes(): IAutoMoviePhysicalControllerCheckpoint["episodes"] {
        throw failure;
      },
    };
    original.checkpoints[start] = new Uint8Array();
    assert.throws(
      (): void => {
        AutoMovieEnginePhysicalSimulation.restoreCheckpoint(
          input,
          previous,
          new AutoMovieEnginePhysicsCache("prefix", 1, start + 1),
          start,
          [],
        );
      },
      (error: unknown): boolean => error === failure,
    );
  });
});

describe("AutoMovieEnginePhysicalSimulation.prepareTargetSampler", (): void => {
  /**
   * `samplePhysicalTarget` interpolates two goal poses and derives world
   * velocities from the same shortest arc.
   *
   * Goals: identity at the origin, then a quarter turn about z at (2, 0, 0); rate
   * 10 per second.
   *
   * Scenarios:
   *
   * 1. Halfway, the position is (1, 0, 0) and the rotation an eighth turn (z = sin
   *    22.5 degrees).
   * 2. The linear velocity is the displacement times the rate: (20, 0, 0).
   * 3. The angular velocity is the quarter turn times the rate about z: 5 pi.
   * 4. With equal rotations the angular velocity is zero.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes fractional goal position and shortest-arc rotation with world linear and angular velocities.
   * @evidence contracts/development/testing.md#behavioral-verification Samples midway between an identity pose and a translated quarter turn, then repeats with rotation held constant.
   * @evidence contracts/development/testing.md#independent-expectations Linear interpolation gives x = 1 and velocity x = 20 at 10 Hz. Half a quarter turn gives quaternion z = sin 22.5°, while angular speed is 5π or zero.
   */
  test("`samplePhysicalTarget` interpolates two goal poses and derives world velocities from the same shortest arc", (): void => {
    const h: number = Math.SQRT1_2;
    const before: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const after: IAutoMovieRigidTransform = {
      position: { x: 2, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: h, w: h },
    };
    const sampled = AutoMovieEnginePhysicalSimulation.prepareTargetSampler(
      before,
      after,
      10,
    )(0.5);
    assert.ok(nclose(sampled.pose.position.x, 1, 1e-12), "position");
    assert.ok(
      nclose(sampled.pose.rotation.z, Math.sin(Math.PI / 8), 1e-12) &&
        nclose(sampled.pose.rotation.w, Math.cos(Math.PI / 8), 1e-12),
      "rotation",
    );
    assert.ok(
      nclose(sampled.velocity.x, 20, 1e-9) &&
        nclose(sampled.velocity.y, 0, 1e-9) &&
        nclose(sampled.velocity.z, 0, 1e-9),
      "velocity",
    );
    assert.ok(nclose(sampled.angularVelocity.z, 5 * Math.PI, 1e-9), "angular");
    const still = AutoMovieEnginePhysicalSimulation.prepareTargetSampler(
      before,
      { ...before, position: { x: 1, y: 0, z: 0 } },
      10,
    )(1);
    assert.deepEqual(still.angularVelocity, { x: 0, y: 0, z: 0 }, "no turn");
  });
});

describe("AutoMovieEnginePhysicalSimulation.prepareFitWholeBodyTarget", (): void => {
  /**
   * A whole body held on one support reaches a goal its free limb alone cannot,
   * inside every ROM and without moving the contact.
   *
   * Scenarios:
   *
   * 1. Rerooting inverts exactly the joints on the path to the held segment and
   *    mirrors their ranges; other joints are shared unchanged.
   * 2. The polygon man's right ankle cannot reach a goal 1.35 m high and 0.55 m
   *    ahead by its own leg: hip flexion stops at 120 degrees, 133 degrees away
   *    from straight down.
   * 3. Holding the left ankle and freeing the left leg and trunk, the pelvis tilts
   *    and the same goal is reached within 5 mm.
   * 4. Every original joint stays inside its declared ROM, its anchors coincide, and
   *    the held contact point does not move.
   * 5. A declared shin approach turns the shin toward it, and the report splits the
   *    point and approach residuals; the fit is local, so a weighted approach
   *    trades point error for direction.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes rerooting for a held contact, reach from additional joints, original range and anchor limits, and the optional approach direction.
   * @evidence contracts/development/testing.md#behavioral-verification Fits the same ankle target first with a single leg and then with the pelvis and opposite leg free, tests approach weighting and verifies the restored joint tree.
   * @evidence contracts/development/testing.md#independent-expectations The ankle target requires 133° against the lone hip's 120° limit. Whole-body motion reaches within 5 mm while declared anchors and the planted point remain fixed.
   */
  test("reroots a profile and fits the whole body to a held goal", (): void => {
    const { profile } = PhysicalModelFixtures.stickman();
    const neutral: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
      profile.segments.map(
        (s: IAutoMoviePhysicalSegment): [string, IAutoMovieRigidTransform] => [
          s.bone,
          structuredClone(s.neutral),
        ],
      ),
    );

    // Rerooting on the left shank inverts its knee and hip only.
    const rerooted: P = requirePhysicalSimulationFixture(AutoMovieEnginePhysics.rerootPhysicalProfile(
      profile,
      "leftLowerLeg",
    ));
    const changed: string[] = rerooted.joints
      .filter(
        (joint: IAutoMoviePhysicalJoint, k: number): boolean =>
          joint !== profile.joints[k],
      )
      .map((joint: IAutoMoviePhysicalJoint): string => joint.id);
    const original: IAutoMoviePhysicalJoint = profile.joints.find(
      (joint: IAutoMoviePhysicalJoint): boolean => joint.id === "leftUpperLeg",
    )!;
    const hip: IAutoMoviePhysicalJoint = rerooted.joints.find(
      (joint: IAutoMoviePhysicalJoint): boolean => joint.id === "leftUpperLeg",
    )!;
    assert.deepEqual(
      changed.sort((a: string, b: string): number => a.localeCompare(b)),
      ["leftLowerLeg", "leftUpperLeg"],
      "inverted path",
    );
    assert.ok(
      hip.parent === "leftUpperLeg" &&
        hip.child === "hips" &&
        hip.axes.every(
          (axis: IAutoMoviePhysicalJointAxis, k: number): boolean =>
            axis.minimum === -original.axes[k]!.maximum &&
            axis.maximum === -original.axes[k]!.minimum,
        ),
      "inverted hip",
    );

    const ankle: IAutoMovieVector3 = { x: 0, y: -0.396, z: 0 };
    const contact: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      neutral.leftLowerLeg!.position,
      ankle,
    );
    const goal: IAutoMovieVector3 = { x: -0.126, y: 1.35, z: -0.55 };
    function fit(
      bones: string[],
      approach?: NonNullable<
        IAutoMovieFitPhysicalWholeBodyTarget.IInput["goal"]["approach"]
      >,
    ): IAutoMovieFitPhysicalWholeBodyTarget.IResult {
      return requirePhysicalSimulationFixture(AutoMovieEnginePhysicalSimulation.prepareFitWholeBodyTarget({
        profile,
        support: {
          bone: "leftLowerLeg",
          minimum: -0.5,
          maximum: 0.5,
        },
        bones,
        iterations: 64,
        tolerance: 1e-4,
      })({
        targets: neutral,
        support: { point: contact, normal: { x: 0, y: 1, z: 0 } },
        goal: {
          bone: "rightLowerLeg",
          localPoint: ankle,
          point: goal,
          ...(approach ? { approach } : {}),
        },
      }));
    }
    const legOnly: IAutoMovieFitPhysicalWholeBodyTarget.IResult = fit([
      "rightUpperLeg",
      "rightLowerLeg",
    ]);
    const whole: IAutoMovieFitPhysicalWholeBodyTarget.IResult = fit([
      "leftLowerLeg",
      "leftUpperLeg",
      "spine",
      "rightUpperLeg",
      "rightLowerLeg",
    ]);
    assert.ok(
      legOnly.position > 0.02,
      `the free leg alone falls short (${legOnly.position} m)`,
    );
    assert.ok(
      whole.position < 0.005,
      `the whole body reaches (${whole.position} m)`,
    );
    inspect(whole.targets);

    // A declared shin direction, turned forward and up, pulls the fit toward it.
    const direction: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x: 0,
      y: 0.5,
      z: -1,
    });
    const approached: IAutoMovieFitPhysicalWholeBodyTarget.IResult = fit(
      ["leftLowerLeg", "leftUpperLeg", "spine", "rightUpperLeg", "rightLowerLeg"],
      { localDirection: { x: 0, y: -1, z: 0 }, direction, weight: 0.02 },
    );
    function shin(targets: Record<string, IAutoMovieRigidTransform>): number {
      return AutoMovieEngineVector3.dot(
        AutoMovieEngineQuaternion.rotateVector(targets.rightLowerLeg!.rotation, {
          x: 0,
          y: -1,
          z: 0,
        }),
        direction,
      );
    }
    assert.ok(
      shin(approached.targets) > shin(whole.targets) + 0.05 &&
        Math.abs(
          approached.residual -
            Math.hypot(approached.position, approached.approach),
        ) < PhysicalTolerance.ROUNDING,
      `approach followed (${shin(whole.targets)} -> ${shin(approached.targets)})`,
    );
    inspect(approached.targets);

    /** Anchors, ROM and the held contact, measured on the original tree. */
    function inspect(targets: Record<string, IAutoMovieRigidTransform>): void {
      const failures: string[] = [];
      for (const joint of profile.joints) {
        const parent: IAutoMovieRigidTransform = targets[joint.parent]!;
        const child: IAutoMovieRigidTransform = targets[joint.child]!;
        const a: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          parent.position,
          AutoMovieEngineQuaternion.rotateVector(
            parent.rotation,
            joint.parentFrame.position,
          ),
        );
        const b: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          child.position,
          AutoMovieEngineQuaternion.rotateVector(
            child.rotation,
            joint.childFrame.position,
          ),
        );
        if (
          AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(a, b)) >
          PhysicalTolerance.ACCUMULATED
        )
          failures.push(`${joint.id}: anchor`);
        if (
          AutoMovieEnginePhysics.prepareMeasurePhysicalJointLimits(joint)(
            parent,
            child,
          ).some(
            (coordinate): boolean =>
              coordinate.violation > PhysicalTolerance.ACCUMULATED,
          )
        )
          failures.push(`${joint.id}: ROM`);
      }
      const held: IAutoMovieRigidTransform = targets.leftLowerLeg!;
      const moved: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          AutoMovieEngineVector3.add(
            held.position,
            AutoMovieEngineQuaternion.rotateVector(held.rotation, ankle),
          ),
          contact,
        ),
      );
      if (moved > PhysicalTolerance.ACCUMULATED)
        failures.push(`contact moved ${moved} m`);
      assert.deepEqual(failures, [], "anchored, admitted and held");
    }
  });
});

describe("AutoMovieEnginePhysicalSimulation settling", (): void => {
  /** Two seconds at 120 Hz. */
  const DURATION: number = 2;

  /**
   * The unturned box's scene with a kinematic 0.4 m arm at its height 1 m to its
   * left, which holds still until 1 s and then sweeps right at 1 m/s, meeting the
   * settled box at 1.7 s.
   */
  function swept(): IAutoMoviePhysicalSimulationInput.IInput {
    const input: IAutoMoviePhysicalSimulationInput.IInput = scene(0);
    const arm: P = structuredClone(input.bodies[0]!.profile);
    arm.id = "arm";
    const shape: P["segments"][number]["shapes"][number] =
      arm.segments[0]!.shapes[0]!;
    if (shape.kind === "box") shape.halfExtents = { x: 0.2, y: 0.05, z: 0.05 };
    const body: IAutoMoviePhysicalSimulationInput.IBody = PhysicalFixtures.body(
      "arm",
      arm,
      DURATION,
    );
    body.mode = { kind: "kinematic" };
    body.targets.forEach(
      (target: IAutoMoviePhysicalSimulationInput.ITarget, step: number): void => {
        target.segments.root = {
          position: { x: -1 + Math.max(0, step / 120 - 1), y: 0.1, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        };
      },
    );
    input.bodies.push(body);
    return input;
  }

  /**
   * The unturned box's scene with a frictionless twin dropped 0.6 m to its left,
   * which a 5 N s blow at 1.25 s sends sliding into it.
   */
  async function collide(
    settleDuration: number,
  ): Promise<IAutoMoviePhysicalFrame[]> {
    const input: IAutoMoviePhysicalSimulationInput.IInput = scene(0);
    input.settleDuration = settleDuration;
    const slider: P = structuredClone(input.bodies[0]!.profile);
    slider.id = "slider";
    slider.materials[0]!.friction = 0;
    slider.centerOfMass.x = -0.6;
    slider.segments[0]!.neutral.position.x = -0.6;
    input.bodies.push(PhysicalFixtures.body("slider", slider, DURATION));
    input.impulses.push({
      step: 150,
      body: "slider",
      bone: "root",
      point: { x: -0.6, y: 0.1, z: 0 },
      impulse: { x: 5, y: 0, z: 0 },
    });
    return requirePhysicalSimulationFixture(await Simulation.compute(input)).cache.frames;
  }

  /** The dropped box's scene, turned `turn` degrees about the vertical. */
  function scene(turn: number = 10): IAutoMoviePhysicalSimulationInput.IInput {
    const neutral: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0.25, z: 0 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        turn,
      ),
    };
    const profile: P = {
      id: "box",
      mass: 1,
      centerOfMass: { ...neutral.position },
      provenance: "Uniform 1 kg cube, 0.2 m; I = m (2 h^2) / 3 per axis.",
      joints: [],
      materials: [
        {
          id: "wood",
          friction: 0.5,
          restitution: 0,
          compliance: 0,
          damping: 0.02,
        },
      ],
      segments: [
        {
          bone: "root",
          mass: 1,
          neutral,
          centerOfMass: { x: 0, y: 0, z: 0 },
          inertia: { x: 0.02 / 3, y: 0.02 / 3, z: 0.02 / 3 },
          inertiaRotation: { x: 0, y: 0, z: 0, w: 1 },
          shapes: [
            {
              id: "body",
              material: "wood",
              kind: "box",
              halfExtents: { x: 0.1, y: 0.1, z: 0.1 },
              transform: {
                position: { x: 0, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
              },
            },
          ],
        },
      ],
    };
    const input: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input(
        [PhysicalFixtures.body("box", profile, DURATION)],
        DURATION,
      );
    input.gravity = { x: 0, y: -9.81, z: 0 };
    input.floor = 0;
    return input;
  }

  /** The box's root record in a frame. */
  function box(frame: IAutoMoviePhysicalFrame): IAutoMoviePhysicalSegmentState {
    return frame.bodies.box!.root!;
  }

  /**
   * The first frame from which every later frame repeats it, or -1 when the last
   * two frames differ.
   */
  function firstHeld(frames: readonly IAutoMoviePhysicalFrame[]): number {
    const last: string = JSON.stringify(box(frames.at(-1)!));
    let index: number = frames.length - 1;
    while (index > 0 && JSON.stringify(box(frames[index - 1]!)) === last) index--;
    return index === frames.length - 1 ? -1 : index;
  }

  /**
   * A passive body that stays still settles (`AutoMovieEnginePhysicalSimulation
   * .compute`, `IAutoMoviePhysicalSimulationInput.IInput.settleDuration`): its
   * pose holds bit for bit, its floor contact stays open, the solver stops once
   * nothing can move it, and an impulse wakes it from the held pose.
   *
   * Fixture: a 1 kg, 0.2 m box, turned 10 degrees about the vertical, dropped
   * flat from 0.25 m onto the floor under gravity with no restitution, tracking
   * withdrawn throughout.
   *
   * Scenarios:
   *
   * 1. From some frame within the film, every frame repeats the held record, with
   *    zero velocities; its floor episode runs to the film's end; and the solver
   *    steps fewer intervals than the film has.
   * 2. With settling disabled by a span longer than the film, no two late frames
   *    repeat and the solver steps every interval.
   * 3. An impulse at 1.8 s, after the box settled: the frames before it equal the
   *    undisturbed run's, and the box moves after it.
   * 4. That edit resumed from the undisturbed run's checkpoint inside the settled
   *    span equals the fresh run bit for bit, frames and receipts.
   * 5. The box spun at 3 rad/s about the vertical before it lands: the floor patch's
   *    torsional friction stops the spin by 0.4 s, and the box settles. Without
   *    it the box kept turning at 0.066 rad/s for the whole film.
   * 6. An unturned box settled before a frictionless twin slides into it at 5 m/s
   *    moves as it does when settling is off. Its bounds meet the twin's within
   *    one substep of the strike, so waking on the substep's starting poses left
   *    it kinematic for that substep: the twin rebounded from it as from a wall
   *    and it moved 0.45 mm.
   * 7. Beside a kinematic arm that holds still and then sweeps into it, the unturned
   *    box settles and holds; the solver stops counting intervals once only the
   *    arm moves, though the arm keeps moving; the arm's bounds wake the box,
   *    which it pushes aside; and a later blow resumed from that run's checkpoint
   *    inside the settled span equals the fresh run bit for bit. Before kinematic
   *    bodies were exempt, the arm kept every interval solved.
   */
  test("holds settled bodies until a disturbance wakes them", async (): Promise<void> => {
    const count: number = DURATION * 120;
    const input: IAutoMoviePhysicalSimulationInput.IInput = scene();
    const settled: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(input));
    const frames: IAutoMoviePhysicalFrame[] = settled.cache.frames;
    const held: number = firstHeld(frames);
    // The last floor contact, read back from the end of the receipts.
    let floor: IAutoMovieContactReceipt | undefined;
    for (let i: number = settled.cache.contacts.length - 1; i >= 0; --i) {
      const receipt: IAutoMovieContactReceipt = settled.cache.contacts[i]!;
      if (receipt.a.body === "floor" || receipt.b.body === "floor") {
        floor = receipt;
        break;
      }
    }
    const record: IAutoMoviePhysicalSegmentState = box(frames[count]!);
    assert.deepEqual(
      {
        settled: held > 0 && held < count * 0.75,
        rest:
          [record.velocity, record.angularVelocity].every(
            (v: IAutoMoviePhysicalSegmentState["velocity"]): boolean =>
              v.x === 0 && v.y === 0 && v.z === 0,
          ) && Math.abs(record.position.y - 0.1) < 0.002,
        contact: floor?.end,
        early: settled.recomputedSteps < count,
      },
      { settled: true, rest: true, contact: DURATION, early: true },
      "a still box holds its pose, its contact and ends its solver steps early",
    );

    // 2.
    const restless: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute({
      ...structuredClone(input),
      settleDuration: 2 * DURATION,
    }));
    assert.deepEqual(
      {
        held: firstHeld(restless.cache.frames),
        steps: restless.recomputedSteps,
      },
      { held: -1, steps: count },
      "a span longer than the film never settles",
    );

    // 3.
    const struck: IAutoMoviePhysicalSimulationInput.IInput =
      structuredClone(input);
    const step: number = Math.round(1.8 * 120);
    struck.impulses.push({
      step,
      body: "box",
      bone: "root",
      point: { ...record.position },
      impulse: { x: 1, y: 0, z: 0 },
    });
    const woken: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(struck));
    assert.ok(
      held < step - 1 &&
        JSON.stringify(woken.cache.frames.slice(0, step)) ===
          JSON.stringify(frames.slice(0, step)) &&
        box(woken.cache.frames[count]!).position.x > record.position.x + 0.01,
      "an impulse after settling wakes the box from its held pose",
    );

    // 4.
    const resumed: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(
      struck,
      settled,
    ));
    assert.deepEqual(
      {
        resumedFrom: resumed.recomputedSteps < woken.recomputedSteps,
        frames: JSON.stringify(resumed.cache.frames),
        contacts: JSON.stringify(resumed.cache.contacts),
      },
      {
        resumedFrom: true,
        frames: JSON.stringify(woken.cache.frames),
        contacts: JSON.stringify(woken.cache.contacts),
      },
      "a run resumed inside the settled span repeats the fresh run",
    );

    // 5. A couple of 0.1 N s at 0.1 m either side of the centre, I = 0.02 / 3.
    const spun: IAutoMoviePhysicalSimulationInput.IInput = structuredClone(input);
    for (const side of [1, -1])
      spun.impulses.push({
        step: 1,
        body: "box",
        bone: "root",
        point: { x: 0.1 * side, y: 0.25, z: 0 },
        impulse: { x: 0, y: 0, z: -0.1 * side },
      });
    const spinning: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(spun));
    const spunHeld: number = firstHeld(spinning.cache.frames);
    assert.deepEqual(
      {
        spun: box(spinning.cache.frames[12]!).angularVelocity.y > 2.9,
        stopped:
          Math.abs(box(spinning.cache.frames[48]!).angularVelocity.y) < 1e-9,
        settled: spunHeld > 0 && spunHeld < count * 0.75,
      },
      { spun: true, stopped: true, settled: true },
      "a box landing with a spin stops turning and settles",
    );

    // 6.
    const asleep: IAutoMoviePhysicalFrame[] = await collide(0.5);
    const awake: IAutoMoviePhysicalFrame[] = await collide(2 * DURATION);
    // The held rest differs from the unsettled box's micro-motion, which the
    // blow's frictional slide carries to a few millimetres by 1.67 s; the wall
    // left the box 0.55 m short.
    assert.ok(
      JSON.stringify(box(asleep[100]!)) === JSON.stringify(box(asleep[149]!)) &&
        box(awake[200]!).position.x > 0.3 &&
        Math.abs(box(asleep[200]!).position.x - box(awake[200]!).position.x) <
          0.02,
      "a settled box takes a fast blow as an unsettled one does",
    );

    // 7.
    const sweep: IAutoMoviePhysicalSimulationInput.IInput = swept();
    const swung: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(sweep));
    const nudged: IAutoMoviePhysicalSimulationInput.IInput =
      structuredClone(sweep);
    nudged.impulses.push({
      step: 230,
      body: "box",
      bone: "root",
      point: { x: 0, y: 0.1, z: 0 },
      impulse: { x: 0, y: 0, z: 0.5 },
    });
    const fresh: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(nudged));
    const continued: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(
      nudged,
      swung,
    ));
    const frames7: IAutoMoviePhysicalFrame[] = swung.cache.frames;
    assert.deepEqual(
      {
        held:
          JSON.stringify(box(frames7[120]!)) ===
          JSON.stringify(box(frames7[200]!)),
        solved: swung.recomputedSteps < count,
        woken: box(frames7[count]!).position.x > 0.1,
        resumed: continued.recomputedSteps < fresh.recomputedSteps,
        frames: JSON.stringify(continued.cache.frames),
        contacts: JSON.stringify(continued.cache.contacts),
      },
      {
        held: true,
        solved: true,
        woken: true,
        resumed: true,
        frames: JSON.stringify(fresh.cache.frames),
        contacts: JSON.stringify(fresh.cache.contacts),
      },
      "a kinematic arm neither keeps the solver running nor misses a settled box",
    );
  });
});
