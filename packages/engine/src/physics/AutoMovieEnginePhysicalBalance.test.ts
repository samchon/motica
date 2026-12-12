import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalBalance,
  IAutoMoviePhysicalContactSupportRows,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalPointBound,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSupportPatch,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEnginePhysicalBalance,
  AutoMovieEnginePhysicalBalance as Balance,
  type AutoMovieEnginePhysicalBalanceTypes,
  AutoMovieEnginePhysicalGeometry,
  AutoMovieEnginePhysicalTracking,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "../index";
import {
  PhysicalDisturbance,
} from "../internal/test/engine/PhysicalDisturbance";
import {
  PhysicalModelFixtures,
} from "../internal/test/engine/PhysicalModelFixtures";
import {
  PhysicalStepChoice as S,
} from "../internal/test/engine/PhysicalStepChoice";
import {
  PhysicalSupportFixtures,
} from "../internal/test/engine/PhysicalSupportFixtures";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";
import { requirePhysicalSimulationFixture } from "../internal/test/engine/requirePhysicalSimulationFixture";

/** Rectangular support geometry and declared timing, without a species name. */
function supports(count: number): IAutoMovieFootfallPattern {
  return {
    id: `supports-${count}`,
    minimumSupports: 1,
    limbs: Array.from(
      { length: count },
      (
        _: unknown,
        index: number,
      ): {
        bone: string;
        chain: string[];
        phase: number;
        duty: number;
        offset: { forward: number; left: number };
        stride: { speed: number; length: number }[];
      } => ({
        bone: `support-${index}`,
        chain: ["root", `support-${index}`],
        phase: index / count,
        duty: 0.6,
        offset: {
          forward: count === 4 ? (index < 2 ? 0.3 : -0.3) : 0,
          left: index % 2 === 0 ? 0.2 : -0.2,
        },
        stride: [
          { speed: 0, length: 0.6 },
          { speed: 2, length: 0.6 },
        ],
      }),
    ),
  };
}

/** Gravity's magnitude, metres per second squared. */
const GRAVITY: number = 9.81;

/** The authored mass center's height over the floor, metres. */
const HEIGHT: number = 0.9;

/** Half a sole's length along world z, metres. */
const HALF: number = 0.125;

/** Independent placement of every carrier in one fitted candidate. */
type Poses = Record<string, IAutoMovieRigidTransform>;

/** The step either side of a branch a sample is read at, seconds. */
const STEP: number = 1e-7;

/**
 * How far the span may jump across a branch, metres: its rate of order a metre
 * per second over the two steps either side, with room for the branch's corner,
 * under 1e-4.
 */
const JOIN: number = 1e-4;

/** The body's mass, kilograms. */
const MASS: number = 75;

describe("AutoMovieEnginePhysicalBalance.prepareBracing", (): void => {
  /**
   * `physicalBalanceBracing` keeps bounded effort while the body can still stand
   * and withdraws it on collapse.
   *
   * Assessment: unrecoverable, capture point (2, 0, 0), support polygon the
   * square of half-side 0.5, floor 0, minimum centre height 0.4, root shift cap
   * 0.2, recovery exhausted.
   *
   * Scenarios:
   *
   * 1. Centre at height 1: full root strength and a shift of -0.2 along x (towards
   *    the polygon, at the cap), none in y or z.
   * 2. Centre at height 0.3, below the minimum: the strength is withdrawn to 0.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines capped root bracing under exhausted recovery and withdrawal below the minimum center height.
   * @evidence contracts/development/testing.md#behavioral-verification Calls bracing with one unrecoverable support fixture and centers at 1 m and 0.3 m above the floor.
   * @evidence contracts/development/testing.md#independent-expectations The stance is behind the capture point, so the 0.2 m cap fixes the x correction at -0.2 with y and z zero. The 0.3 m center falls below the 0.4 m threshold.
   */
  test("`physicalBalanceBracing` keeps bounded effort while the body can still stand and withdraws it on collapse", (): void => {
    const point: IAutoMovieVector3 = { x: 2, y: 0, z: 0 };
    const assessment: IAutoMoviePhysicalBalance.IResult = {
      state: "unrecoverable",
      capturePoint: point,
      outside: 1.5,
      polygon: [
        { x: -0.5, y: 0, z: -0.5 },
        { x: 0.5, y: 0, z: -0.5 },
        { x: 0.5, y: 0, z: 0.5 },
        { x: -0.5, y: 0, z: 0.5 },
      ],
    };
    const brace = AutoMovieEnginePhysicalBalance.prepareBracing({
      minimumCenterHeight: 0.4,
      maximumRootShift: 0.2,
    });
    const common = {
      assessment,
      floor: 0,
      exhausted: true,
    };
    const standing = brace({
      ...common,
      center: { x: 0, y: 1, z: 0 },
    });
    const fallen = brace({
      ...common,
      center: { x: 0, y: 0.3, z: 0 },
    });
    assert.equal(standing.rootStrength, 1, "strength");
    assert.ok(nclose(standing.shift.x, -0.2, 1e-12), "shift x");
    assert.equal(standing.shift.y, 0, "shift y");
    assert.ok(nclose(standing.shift.z, 0, 1e-12), "shift z");
    assert.equal(fallen.rootStrength, 0, "collapse");
  });
});

describe("AutoMovieEnginePhysicalBalance.exhaustion", (): void => {
  /**
   * Exhausted support recovery withdraws default tracking, while an explicit
   * joint strength keeps its own effort.
   *
   * Policy duration: 0.25 s.
   *
   * Scenarios:
   *
   * 1. The first unrecoverable tick at 1 s opens the loss clock at 1.
   * 2. At 1.24 s the clock keeps its start and is not exhausted; at 1.25 s it is.
   * 3. A recoverable tick closes the clock; a failed landing exhausts at once.
   * 4. Tracking is withdrawn at strength 0 (also with a zero explicit joint
   *    strength) and kept with a positive joint strength 1 or a body strength of
   *    1e-9.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines the unrecoverable tick clock, immediate failed-landing exhaustion and strength-dependent tracking withdrawal.
   * @evidence contracts/development/testing.md#behavioral-verification Advances the balance and tracking state at 1, 1.24 and 1.25 s, resets via recovery, and checks failed landing and explicit strengths.
   * @evidence contracts/development/testing.md#independent-expectations The declared 0.25 s loss duration exhausts at 1.25 s after onset at 1. Positive explicit joint and body strength retain effort, including a body strength of 1e-9.
   */
  test("exhausted support recovery withdraws default tracking, while an explicit joint strength keeps its own effort", (): void => {
    const duration: number = 0.25;
    assert.deepEqual(AutoMovieEnginePhysicalBalance.exhaustion({
        unrecoverable: true,
        time: 1,
        duration,
      }), { lostSince: 1, exhausted: false }, "opens");
    assert.deepEqual(AutoMovieEnginePhysicalBalance.exhaustion({
        unrecoverable: true,
        lostSince: 1,
        time: 1.24,
        duration,
      }), { lostSince: 1, exhausted: false }, "one tick before");
    assert.deepEqual(AutoMovieEnginePhysicalBalance.exhaustion({
        unrecoverable: true,
        lostSince: 1,
        time: 1.25,
        duration,
      }), { lostSince: 1, exhausted: true }, "at the duration");
    assert.deepEqual(AutoMovieEnginePhysicalBalance.exhaustion({
        unrecoverable: false,
        lostSince: 1,
        time: 2,
        duration,
      }), { lostSince: undefined, exhausted: false }, "recovers");
    assert.deepEqual(AutoMovieEnginePhysicalBalance.exhaustion({
        unrecoverable: false,
        failedLanding: true,
        time: 2,
        duration,
      }), { lostSince: undefined, exhausted: true }, "failed landing");
    assert.deepEqual([
        AutoMovieEnginePhysicalTracking.withdrawn({ strength: 0 }),
        AutoMovieEnginePhysicalTracking.withdrawn({
          strength: 0,
          jointStrength: { knee: 1 },
        }),
        AutoMovieEnginePhysicalTracking.withdrawn({
          strength: 0,
          jointStrength: { knee: 0 },
        }),
        AutoMovieEnginePhysicalTracking.withdrawn({ strength: 1e-9 }),
      ], [true, false, true, false], "withdrawal");
  });
});

describe("AutoMovieEnginePhysicalBalance.assess", (): void => {
  /**
   * Assesses a body over four fixed supports. Increasing forward speed from rest
   * to 2 m/s and then 20 m/s passes through supported, recovery and unrecoverable
   * states.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Checks the supported, recovery and unrecoverable states for increasing forward velocity over four point supports.
   * @evidence contracts/development/testing.md#behavioral-verification Calls balance assessment directly at 0, 2 and 20 m/s using a rectangular stance, a 1 m center height and a 0.7 m step limit.
   * @evidence contracts/development/testing.md#independent-expectations Zero speed leaves the capture point inside. The same geometry and finite reach admit recovery at 2 m/s and rule it out at 20 m/s.
   */
  test("assesses a body over four fixed supports", (): void => {
    const pattern: IAutoMovieFootfallPattern = supports(4);
    const contacts: IAutoMoviePhysicalSupportPatch[] = pattern.limbs.map(
      (limb: (typeof pattern.limbs)[number]): IAutoMoviePhysicalSupportPatch => ({
        bone: limb.bone,
        position: { x: limb.offset.forward, y: 0, z: limb.offset.left },
        points: [{ x: limb.offset.forward, y: 0, z: limb.offset.left }],
      }),
    );
    const read = Balance.prepareAssess({
      gravity: 9.81,
      pattern,
      maximumStep: 0.7,
      margin: 0.01,
    });
    function assess(speed: number): IAutoMoviePhysicalBalance.IResult {
      return read({
        center: { x: 0, y: 1, z: 0 },
        velocity: { x: speed, y: 0, z: 0 },
        floor: 0,
        supports: contacts,
        unavailable: [],
      });
    }
    assert.ok(assess(0).state === "supported" &&
        assess(2).state === "recovery" &&
        assess(20).state === "unrecoverable", "increasing disturbance changes recovery feasibility");
  });
});

describe("AutoMovieEnginePhysicalBalance.preparePlan", (): void => {
  /**
   * The plan phase keeps a body supported while its capture point stands over its
   * planted soles (`AutoMovieEnginePhysicalBalance.plan`).
   *
   * Two soles 0.1 by 0.25 m stand 0.1 m either side of the mass center, 0.9 m up,
   * the authored mass center at rest above it.
   *
   * Scenarios:
   *
   * 1. Quiet: at rest, the capture point is the mass center's foot, inside the
   *    soles: the body is supported, nothing lies outside, a stale outside clock
   *    and failed landing are cleared, the rate is sqrt(g / h) at the authored
   *    height and the plan's capture point is the authored center's.
   * 2. Pushed: moving 1 m/s forward at a held rate of 3 per second, the capture
   *    point stands 1 / 3 m ahead, outside the soles' front edge by that less
   *    their half length; the body stays supported and its outside clock runs
   *    on.
   * 3. Failed landing: the same push after a failed landing is unrecoverable, and
   *    the failure is kept.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains capture state, outside distance and failure history when a planted body is quiet or pushed.
   * @evidence contracts/development/testing.md#behavioral-verification Plans balance for two fixed soles and a center above them at rest, with forward velocity and after a failed landing.
   * @evidence contracts/development/testing.md#independent-expectations At rest the capture point is the center's floor projection and frequency is √(g/h). At 1 m/s and 3 Hz the forward lead is 1/3 m and the explicit landing failure remains.
   */
  test("the plan phase keeps a body supported while its capture point stands over its planted soles (`AutoMovieEnginePhysicalBalance.plan`)", (): void => {
    const failures: string[] = [];
    function near(name: string, actual: number, expected: number): void {
      if (!(Math.abs(actual - expected) <= PhysicalTolerance.ACCUMULATED))
        failures.push(`${name}: ${actual} against ${expected}`);
    }
    function sole(x: number): IAutoMovieVector3[] {
      return [x - 0.05, x + 0.05].flatMap((across: number): IAutoMovieVector3[] =>
        [-HALF, HALF].map(
          (ahead: number): IAutoMovieVector3 => ({ x: across, y: 0, z: ahead }),
        ),
      );
    }
    const profile = { segments: [], mass: 1 };
    const planAt = AutoMovieEnginePhysicalBalance.preparePlan(profile, undefined);
    const stance: AutoMovieEnginePhysicalBalance.IPlanInput["stance"] = {
      planted: [
        { bone: "leftFoot", points: sole(0.1), position: { x: 0.1, y: 0, z: 0 } },
        {
          bone: "rightFoot",
          points: sole(-0.1),
          position: { x: -0.1, y: 0, z: 0 },
        },
      ],
      plane: 0,
      tilt: 0,
    };
    function plan(
      state: IAutoMoviePhysicalRecoveryState,
      velocity: number,
    ): AutoMovieEnginePhysicalBalance.IPlanResult {
      const center: IAutoMovieVector3 = { x: 0, y: HEIGHT, z: 0 };
      const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
      // The authored command's centre stands in for the profile's segments.
      const sense: AutoMovieEnginePhysicalBalance.IPlanSense = {
        center,
        velocity: { x: 0, y: 0, z: velocity },
        gravity: GRAVITY,
        floor: 0,
        time: 0,
        command: { center, velocity: zero, acceleration: zero },
        profile,
        targets: {},
      };
      return planAt({ state, sense, stance });
    }
    function stale(failed: boolean): IAutoMoviePhysicalRecoveryState {
      return {
        last: "supported",
        steps: [],
        offsets: {},
        outsideSince: 0.1,
        ...(failed ? { failedLanding: true } : {}),
      };
    }

    // 1. Quiet.
    const given: IAutoMoviePhysicalRecoveryState = stale(true);
    const quiet: AutoMovieEnginePhysicalBalance.IPlanResult = plan(given, 0);
    if (
      quiet.state.last !== "supported" ||
      quiet.assessment.state !== "supported"
    )
      failures.push(
        `quiet: ${quiet.state.last}, assessed ${quiet.assessment.state}`,
      );
    near("quiet outside", quiet.assessment.outside, 0);
    if (
      quiet.state.outsideSince !== undefined ||
      quiet.state.failedLanding !== undefined
    )
      failures.push("quiet: the outside clock or the failed landing stayed");
    if (given.outsideSince !== 0.1 || given.failedLanding !== true)
      failures.push("quiet: the input state was written");
    near("quiet rate", quiet.state.omega!, Math.sqrt(GRAVITY / HEIGHT));
    near("quiet planned capture x", quiet.state.desired!.position.x, 0);
    near("quiet planned capture z", quiet.state.desired!.position.z, 0);
    near("quiet capture z", quiet.assessment.capturePoint.z, 0);

    // 2. Pushed, at a held rate.
    const pushed: AutoMovieEnginePhysicalBalance.IPlanResult = plan(
      { ...stale(false), omega: 3 },
      1,
    );
    if (pushed.state.last !== "supported")
      failures.push(`pushed: ${pushed.state.last}`);
    near("pushed capture z", pushed.assessment.capturePoint.z, 1 / 3);
    near("pushed outside", pushed.assessment.outside, 1 / 3 - HALF);
    if (pushed.state.outsideSince !== 0.1)
      failures.push("pushed: the outside clock was cleared");

    // 3. Failed landing.
    const failed: AutoMovieEnginePhysicalBalance.IPlanResult = plan(
      { ...stale(true), omega: 3 },
      1,
    );
    if (
      failed.state.last !== "unrecoverable" ||
      failed.assessment.state !== "unrecoverable" ||
      failed.state.failedLanding !== true
    )
      failures.push(`failed landing: ${failed.state.last}`);
    assert.deepEqual(failures, [], "balance plan assessment");
  });
});

describe("AutoMovieEnginePhysicalBalance.preparePlanTargets", (): void => {
  /**
   * Planted geometry stays on its declared plane through floor and contact
   * fitting.
   *
   * Scenarios:
   *
   * 1. Independent supports tilted 6° and −5° lift a sole edge by 10 mm or more, far
   *    outside the 0.2 mm display bound. Floor fitting returns them to an
   *    explicitly feasible flat pose within its tolerance. Re-tilted −5° and 6°,
   *    the contact fit restores the original world goals and both whole patches
   *    while an additional point relationship is active.
   * 2. An impossible external projection retains its measured distance to the
   *    allowed value instead of claiming the relationship was satisfied.
   * 3. An elevated point that already matches its XYZ goal still has to meet the
   *    declared planted floor or report the outstanding floor error.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains how floor and contact fitting retain planted world goals and expose impossible projection and hover.
   * @evidence contracts/development/testing.md#behavioral-verification Tilts two primitive patches before successive floor and coupled contact fits, and adds unreachable projection and elevated endpoint goals.
   * @evidence contracts/development/testing.md#independent-expectations Authored tilt creates more than 10 mm separation against the 0.2 mm visible limit. Feasible flat poses meet the plane, while incompatible goals report their measured excess.
   */
  test("planted geometry stays on its declared plane through floor and contact fitting", async (): Promise<void> => {
    const profile: IAutoMoviePhysicalProfile = PhysicalModelFixtures.quadrupod();
    const body: string = profile.id;
    const plane: number = -0.0001;
    const tolerance: number = 0.000025;
    const displayedTolerance: number = 0.0002;
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const reference: Poses = translated(plane);
    const pattern: IAutoMovieFootfallPattern = structuredClone(
      PhysicalSupportFixtures.body(profile, 0).balance!.pattern,
    );
    pattern.limbs = pattern.limbs.slice(0, 2);
    const planted: string[] = pattern.limbs.map(
      (limb: IAutoMovieFootfallPattern["limbs"][number]): string => limb.bone,
    );
    for (const limb of pattern.limbs)
      limb.floorPoints = corners(limb.bone, true).map(
        (
          localPoint: IAutoMovieVector3,
        ): { bone: string; localPoint: IAutoMovieVector3 } => ({
          bone: limb.bone,
          localPoint,
        }),
      );
    const goals: Record<string, IAutoMovieVector3> = Object.fromEntries(
      planted.map((bone: string): [string, IAutoMovieVector3] => [
        bone,
        structuredClone(reference[bone]!.position),
      ]),
    );
    let floorTargets: Poses = structuredClone(reference);
    floorTargets = tilt(floorTargets, planted[0]!, 6);
    floorTargets = tilt(floorTargets, planted[1]!, -5);
    const original: string = JSON.stringify({ goals, pattern });
    const fitted = requirePhysicalSimulationFixture(AutoMovieEnginePhysics.preparePlanPhysicalFloorSupportTargets({
      profile,
      pattern,
      floor: plane,
      maximumRootDrop: 0,
      passes: 4,
      iterations: 48,
      tolerance,
    })({
      targets: floorTargets,
      goals,
      planted,
      endpointHeights: Object.fromEntries(
        planted.map((bone: string): [string, number] => [bone, goals[bone]!.y]),
      ),
    }));

    const geometry: IAutoMoviePreparePhysicalGeometry.IQueries =
      await AutoMovieEnginePhysicalGeometry.prepare();
    let contactTargets: Poses = structuredClone(fitted.targets);
    contactTargets = tilt(contactTargets, planted[0]!, -5);
    contactTargets = tilt(contactTargets, planted[1]!, 6);
    const supports: IAutoMoviePhysicalContactSupportRows.ISupport[] =
      pattern.limbs.map(
        (
          limb: IAutoMovieFootfallPattern["limbs"][number],
        ): IAutoMoviePhysicalContactSupportRows.ISupport => ({
          bone: limb.bone,
          point: goals[limb.bone]!,
          patch: {
            contacts: limb.contacts!,
            floorPoints: limb.floorPoints!,
            floor: plane,
          },
        }),
      );
    const bounds: IAutoMoviePhysicalPointBound[] = pattern.limbs.map(
      (
        limb: IAutoMovieFootfallPattern["limbs"][number],
      ): IAutoMoviePhysicalPointBound => {
        const displacement: number =
          goals[limb.bone]!.x - reference.body!.position.x;
        return {
          id: `position-${limb.bone}`,
          chain: limb.chain,
          source: { bone: limb.bone, localPoint: zero },
          reference: { body, bone: "body", localPoint: zero },
          axis: { x: 1, y: 0, z: 0 },
          minimum: displacement,
          maximum: displacement,
          iterations: 32,
          tolerance,
        };
      },
    );
    const contacted = requirePhysicalSimulationFixture(contact(bounds));
    const invalid: IAutoMoviePhysicalPointBound = {
      ...bounds[0]!,
      minimum: bounds[0]!.minimum! + 2,
      maximum: undefined,
    };
    const missed = requirePhysicalSimulationFixture(contact([invalid]));

    const elevated: Poses = translated(0.0004);
    const limb: IAutoMovieFootfallPattern["limbs"][number] = pattern.limbs[0]!;
    const elevatedGoal: IAutoMovieVector3 = { ...elevated[limb.bone]!.position };
    const elevatedFit = requirePhysicalSimulationFixture(AutoMovieEnginePhysicalBalance.preparePlanTargets({
      profile,
      pattern: {
        ...pattern,
        limbs: [{ ...limb, floorPoints: undefined }],
      },
      root: "body",
      floor: 0,
      maximumRootDrop: 0,
      iterations: 12,
      tolerance,
    })({
      pose: elevated.body!,
      targets: elevated,
      goals: { [limb.bone]: { ...elevatedGoal } },
      planted: [limb.bone],
    }));

    const findings: string[] = [];
    const observations: {
      stage: string;
      bone: string;
      gap: number;
      face: number;
      endpointError: number;
    }[] = [];
    disturbed("floor input", floorTargets);
    disturbed("contact input", contactTargets);
    verify("floor", fitted.targets);
    verify("contact", contacted.targets);
    for (const bone of planted)
      if (!(fitted.residuals[bone]! <= tolerance))
        findings.push(`floor/${bone}: fit residual ${fitted.residuals[bone]}`);
    for (const bound of bounds)
      if (!nclose(contacted.residuals[bound.id]!, 0, displayedTolerance))
        findings.push(
          `${bound.id}: contact residual ${contacted.residuals[bound.id]}`,
        );
    const unmet: number =
      invalid.minimum! -
      (missed.targets[invalid.source.bone]!.position.x -
        reference.body!.position.x);
    if (unmet < 0.5 || !nclose(missed.residuals[invalid.id]!, unmet, tolerance))
      findings.push(
        `impossible projection: distance ${unmet}, residual ${missed.residuals[invalid.id]}`,
      );
    const gap: number = minimum(elevatedFit.targets, limb.bone);
    const residual: number = elevatedFit.residuals[limb.bone]!;
    const endpointError: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        elevatedFit.targets[limb.bone]!.position,
        elevatedGoal,
      ),
    );
    const expectedResidual: number = Math.hypot(endpointError, gap);
    if (
      !nclose(gap, 0, displayedTolerance) &&
      !nclose(residual, expectedResidual, tolerance)
    )
      findings.push(
        `elevated planted patch: signed floor gap ${gap}, XYZ error ${endpointError}, residual ${residual}, expected ${expectedResidual}`,
      );
    if (JSON.stringify({ goals, pattern }) !== original)
      findings.push("original goals or patches mutated");
    assert.deepEqual(findings, [], `floor and contact handoff observations ${JSON.stringify(observations)}`);

    /** Forward a prepared pose without rebinding the original support goals. */
    function contact(
      pointBounds: readonly IAutoMoviePhysicalPointBound[],
    ): ReturnType<
      ReturnType<typeof AutoMovieEnginePhysics.preparePlanPhysicalContactTargets>
    > {
      return AutoMovieEnginePhysics.preparePlanPhysicalContactTargets({
        body,
        profiles: { [body]: profile },
        geometry,
        floor: plane,
      })({
        targets: contactTargets,
        actual: { [body]: reference },
        bindings: [],
        pointBounds,
        supports,
      });
    }

    /** Place a complete known flat configuration at a world height. */
    function translated(height: number): Poses {
      return Object.fromEntries(
        profile.segments.map(
          (
            segment: IAutoMoviePhysicalSegment,
          ): [string, IAutoMovieRigidTransform] => [
            segment.bone,
            {
              position: {
                ...segment.neutral.position,
                y: segment.neutral.position.y + height,
              },
              rotation: { ...segment.neutral.rotation },
            },
          ],
        ),
      );
    }

    /**
     * Require each planted sole of an unfitted stage to break the displayed
     * bound, so passing needs the fit.
     */
    function disturbed(stage: string, poses: Poses): void {
      for (const bone of planted) {
        const pose: IAutoMovieRigidTransform = poses[bone]!;
        const lift: number = Math.max(
          ...corners(bone, true).map((point: IAutoMovieVector3): number =>
            Math.abs(
              pose.position.y +
                AutoMovieEngineQuaternion.rotateVector(pose.rotation, point).y -
                plane,
            ),
          ),
        );
        if (lift <= 10 * displayedTolerance)
          findings.push(
            `${stage}/${bone}: disturbance ${lift} stays within the displayed bound`,
          );
      }
    }

    /**
     * Tilt only one support about its admitted joint anchor by an angle in
     * degrees.
     */
    function tilt(poses: Poses, bone: string, angle: number): Poses {
      const joint: IAutoMoviePhysicalJoint = profile.joints.find(
        (candidate: IAutoMoviePhysicalJoint): boolean => candidate.child === bone,
      )!;
      return AutoMovieEnginePhysics.prepareSetPhysicalTargetJointRotation(joint, [
        bone,
      ])(
        poses,
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(angle),
      );
    }

    /**
     * Evaluate exact box corners in the carrier frame independently of floor
     * fitting.
     */
    function corners(bone: string, undersideOnly: boolean): IAutoMovieVector3[] {
      const shape: IAutoMoviePhysicalShape = profile.segments.find(
        (segment: IAutoMoviePhysicalSegment): boolean => segment.bone === bone,
      )!.shapes[0]!;
      if (shape.kind !== "box") throw new Error("Expected independent box");
      const points: IAutoMovieVector3[] = [];
      for (const x of [-1, 1])
        for (const y of undersideOnly ? [-1] : [-1, 1])
          for (const z of [-1, 1])
            points.push(
              AutoMovieEngineVector3.add(
                shape.transform.position,
                AutoMovieEngineQuaternion.rotateVector(shape.transform.rotation, {
                  x: x * shape.halfExtents.x,
                  y: y * shape.halfExtents.y,
                  z: z * shape.halfExtents.z,
                }),
              ),
            );
      return points;
    }

    /**
     * Measure the whole displayed box against floor zero, including its signed
     * gap.
     */
    function minimum(poses: Poses, bone: string): number {
      const pose: IAutoMovieRigidTransform = poses[bone]!;
      return Math.min(
        ...corners(bone, false).map(
          (point: IAutoMovieVector3): number =>
            pose.position.y + AutoMovieEngineQuaternion.rotateVector(pose.rotation, point).y,
        ),
      );
    }

    /**
     * Check the original XYZ point, complete plane and signed display gap
     * together.
     */
    function verify(stage: string, poses: Poses): void {
      for (const bone of planted) {
        const pose: IAutoMovieRigidTransform = poses[bone]!;
        const gap: number = minimum(poses, bone);
        const face: number = Math.max(
          ...corners(bone, true).map((point: IAutoMovieVector3): number =>
            Math.abs(
              pose.position.y +
                AutoMovieEngineQuaternion.rotateVector(pose.rotation, point).y -
                plane,
            ),
          ),
        );
        observations.push({
          stage,
          bone,
          gap,
          face,
          endpointError: AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(pose.position, goals[bone]!),
          ),
        });
        if (
          !nclose(gap, 0, displayedTolerance) ||
          face > tolerance ||
          !vclose(pose.position, goals[bone]!, displayedTolerance)
        )
          findings.push(
            `${stage}/${bone}: signed floor gap ${gap}, face error ${face}, endpoint ${JSON.stringify(pose.position)}`,
          );
      }
    }
  });
});

describe("AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan", (): void => {
  /**
   * A biped's push response is prepared once and sampled as a pure function of
   * time (`preparePhysicalDisturbanceSpan`): its branch points sit where the
   * closed forms put them and its curves join across them.
   *
   * Scenarios, two 0.24 x 0.1 m feet 0.2 m apart facing +z, the centre of mass at
   * 0.9 m, omega = sqrt(9.81 / 0.9), the authored capture point at rest at the
   * origin, a 0.6 m step and a forward push of 1.2 m/s, xi0 = 1.2 / omega:
   *
   * 1. Purity: the two-step span sampled at 16 times in shuffled order gives exactly
   *    the samples in ascending order; before the push it gives the state at the
   *    push.
   * 2. One step, no reaction: with the centre of pressure on the stance foot's front
   *    edge p = 0.12 m, the capture point at the quickest swing's landing, p +
   *    (xi0 - p) e^(omega 0.15), lies within the reach, so one step captures. The
   *    branches are push, trigger at the push, touchdown, standing and end, and
   *    the footstep is viable.
   * 3. Two steps, a 0.1 s reaction: the pivot held on the front edge carries the
   *    capture point to p + (xi0 - p) e^(omega 0.1) by the trigger, and on to
   *    beyond the reach even at the quickest swing's landing, so one step cannot
   *    capture (Koolen et al., Eq. 25). The branches are push, trigger at the
   *    push plus the reaction, touchdown, standing, a second trigger, touchdown
   *    and standing, and end; never a third step.
   * 4. Timing, both spans: each touchdown follows its trigger by a swing within the
   *    reference's [0.15, 0.6] s (`WalkingSingleSupportState`), each standing
   *    comes at least the 0.25 s transfer after its touchdown, and the end 0.25 s
   *    after the last standing.
   * 5. Double support: the pivot is held (saturated) on the support and the capture
   *    point diverges from it as cmp + (xi0 - cmp) e^(omega t) (Hof et al. 2005,
   *    Eq. 3; IHMC `CapturePointTools`).
   * 6. Continuity, both spans: capture point, centre of mass and its velocity join
   *    across every branch.
   * 7. After the end, both spans: the capture point's error from the authored point
   *    at rest decays as e^(-omega K_p t), K_p = 2 (IHMC's proportional law,
   *    Zulu's gain), the pivot free of the support.
   * 8. A 0.05 m/s push, its capture point inside the support and within 0.05 m of
   *    the plan, takes no step: no trigger and no footstep.
   * 9. A 3 m/s push carries the capture point past the reach even at the quickest
   *    swing's landing: its footstep is not viable, a fall.
   * 10. At every sampled time the floor's reaction is the weight m g up and m omega^2
   *     (c - cmp) across at the pivot (the linear inverted pendulum), shared
   *     among the planted feet summing to one, none on a swinging foot.
   * 11. Resume: the span prepared again from the same stored input gives the same
   *     samples bit for bit.
   * 12. Any number of contacts through one path: 2, 3, 4, 6 and 8 soles, 0.1 x 0.06
   *     m, on a 0.3 m ring (a 0.2 m pair for 2), each pushed three ways from rest
   *     with no reaction. 0.05 m/s holds with no step. A capture point 0.08 m
   *     past the front edge, well within the 0.6 m reach, takes exactly one step:
   *     push, trigger, touchdown, standing, end. 3.5 m/s falls. Every span starts
   *     at the push, puts each touchdown straight after its trigger, runs in time
   *     order and joins its capture point and centre of mass across each branch.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes a pure sampled push response, branch timing and continuity, floor reactions, and replay for varied support counts.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares in-place, one-step, two-step and fall paths, permutes reads, and repeats preparation over two through eight contacts.
   * @evidence contracts/development/testing.md#independent-expectations The stance-edge LIPM expression predicts whether a 1.2 m/s push can capture after immediate or delayed reaction. Exponential return, mg and planted shares independently bound the resulting path.
   */
  test("a biped's push response is prepared once and sampled as a pure function of time (`preparePhysicalDisturbanceSpan`)", (): void => {
    const omega: number = Math.sqrt(9.81 / 0.9);
    const t0: number = 0.2;
    const speed: number = 1.2;
    const xi0: number = speed / omega;
    const edge: number = 0.12;
    const reach: number = 0.6;
    const quickest: number = 0.15;
    const rectangle: { x: number; y: number }[] = [
      { x: -0.12, y: -0.05 },
      { x: 0.12, y: -0.05 },
      { x: 0.12, y: 0.05 },
      { x: -0.12, y: 0.05 },
    ];
    function input(
      velocity: number,
      reaction: number,
    ): AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanInput {
      return {
        seconds: t0,
        center: { x: 0, y: 0.9, z: 0 },
        velocity: { x: 0, y: 0, z: velocity },
        omega,
        mass: MASS,
        gravity: 9.81,
        feet: [
          {
            bone: "left",
            side: "left",
            frame: { origin: { x: 0.1, z: 0 }, forward: { x: 0, z: 1 } },
            polygon: rectangle,
          },
          {
            bone: "right",
            side: "right",
            frame: { origin: { x: -0.1, z: 0 }, forward: { x: 0, z: 1 } },
            polygon: rectangle,
          },
        ],
        authored: { position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 } },
        maximumStep: reach,
        reactionSeconds: reaction,
        floor: 0,
      };
    }
    function close(a: number, b: number, tolerance: number): boolean {
      return Math.abs(a - b) <= tolerance;
    }
    function kinds(
      span: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult,
    ): string[] {
      return span.branches.map((branch) => branch.kind);
    }
    const failures: string[] = [];
    function check(name: string, ok: boolean, detail: string = ""): void {
      if (!ok) failures.push(detail ? `${name}: ${detail}` : name);
    }
    function listed(
      span: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult,
    ): string {
      const all: string[] = kinds(span);
      return all.length <= 10
        ? all.join(",")
        : `${all.slice(0, 4).join(",")},...,${all.slice(-3).join(",")} (${all.length} branches)`;
    }
    const one: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult =
      AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan(input(speed, 0));
    const late: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult =
      AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan(input(speed, 0.1));
    const two: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult =
      AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan(input(speed, 0.15));
    // The farthest a capture point can land inside one step's foot: the reach
    // across the 0.2 m stance width, plus the foot's half-length (Koolen et al.,
    // Eq. 25, the step region dilated by the foot).
    const captures: number = Math.sqrt(reach * reach - 0.2 * 0.2) + edge;
    function landing(reaction: number): number {
      return (
        edge +
        (edge + (xi0 - edge) * Math.exp(omega * reaction) - edge) *
          Math.exp(omega * quickest)
      );
    }

    // 1. Purity.
    const end: number = two.branches.at(-1)!.time;
    const times: number[] = Array.from(
      { length: 16 },
      (_, i: number): number => t0 - 0.1 + ((end + 0.6 - t0) * i) / 15,
    );
    const ascending: string[] = times.map((t) => JSON.stringify(two.sample(t)));
    const shuffled: string[] = new Array(16);
    for (const i of times.map((_, k: number): number => (k * 7) % 16))
      shuffled[i] = JSON.stringify(two.sample(times[i]!));
    check(
      "shuffled samples",
      JSON.stringify(shuffled) === JSON.stringify(ascending),
    );
    check(
      "before the push",
      JSON.stringify(two.sample(t0 - 1)) === JSON.stringify(two.sample(t0)),
    );

    // 2. One step captures with no reaction and with a 0.1 s one: the capture
    // point lands inside the step's reach and foot.
    for (const [name, span, reaction] of [
      ["one", one, 0],
      ["late", late, 0.1],
    ] as const) {
      check(`${name}: one-step premise`, landing(reaction) < captures);
      check(
        `${name}: one-step branches`,
        kinds(span).join() === "push,trigger,touchdown,standing,end",
        listed(span),
      );
      check(
        `${name}: trigger after the reaction`,
        close(span.branches[1]!.time, t0 + reaction, PhysicalTolerance.ROUNDING),
      );
      check(`${name}: footstep viable`, span.footstep?.viable === true);
    }

    // 3. A 0.15 s reaction leaves one step short: two steps, never a third,
    // and no fall.
    check("two-step premise", landing(0.15) > captures);
    check(
      "two-step branches",
      kinds(two).filter((kind) => kind === "trigger").length === 2 &&
        !kinds(two).includes("fall") &&
        kinds(two).at(-1) === "end",
      listed(two),
    );
    check(
      "two-step trigger after the reaction",
      close(two.branches[1]!.time, t0 + 0.15, PhysicalTolerance.ROUNDING),
    );

    // 4. Timing.
    const timing: string[] = [];
    for (const [name, span] of [
      ["one", one],
      ["two", two],
    ] as const) {
      const branches: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanBranch[] =
        span.branches;
      branches.forEach(
        (
          branch: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanBranch,
          i: number,
        ): void => {
          const previous:
            | AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanBranch
            | undefined = branches[i - 1];
          if (branch.kind === "touchdown" && previous?.kind === "trigger") {
            const swing: number = branch.time - previous.time;
            if (
              !(
                swing >= quickest - PhysicalTolerance.ROUNDING &&
                swing <= 0.6 + PhysicalTolerance.ROUNDING
              )
            )
              timing.push(`${name}: a ${swing} s swing at ${branch.time} s`);
          }
          if (branch.kind === "standing" && previous?.kind === "touchdown")
            if (
              !(branch.time >= previous.time + 0.25 - PhysicalTolerance.ROUNDING)
            )
              timing.push(
                `${name}: standing ${branch.time - previous.time} s after touchdown`,
              );
          if (branch.kind === "end" && previous?.kind === "standing")
            if (
              !close(
                branch.time,
                previous.time + 0.25,
                PhysicalTolerance.ROUNDING,
              )
            )
              timing.push(
                `${name}: end ${branch.time - previous.time} s after standing`,
              );
        },
      );
    }
    failures.push(...timing);

    // 5. Double support: a held pivot on the support and the capture point's
    // exponential from it.
    const held = two.sample(t0).pivot;
    check(
      "pivot held on the support",
      two.sample(t0).saturated &&
        Math.abs(held.x) <= 0.15 + PhysicalTolerance.ACCUMULATED &&
        Math.abs(held.z) <= edge + PhysicalTolerance.ACCUMULATED,
    );
    for (const t of [0.02, 0.05, 0.09]) {
      const sample: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample =
        two.sample(t0 + t);
      const grow: number = Math.exp(omega * t);
      check(
        `divergence at ${t} s`,
        close(sample.pivot.x, held.x, PhysicalTolerance.ROUNDING) &&
          close(sample.pivot.z, held.z, PhysicalTolerance.ROUNDING) &&
          close(
            sample.capture.z,
            held.z + (xi0 - held.z) * grow,
            PhysicalTolerance.ACCUMULATED,
          ) &&
          close(
            sample.capture.x,
            held.x + (0 - held.x) * grow,
            PhysicalTolerance.ACCUMULATED,
          ),
      );
    }

    // 6. Continuity across every branch.
    const h: number = STEP;
    const jumps: string[] = [];
    for (const [name, span] of [
      ["one", one],
      ["two", two],
    ] as const)
      for (const branch of span.branches.slice(1)) {
        const before: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample =
          span.sample(branch.time - h);
        const after: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample =
          span.sample(branch.time + h);
        for (const [quantity, a, b] of [
          ["capture", before.capture, after.capture],
          ["center", before.center, after.center],
          ["centerVelocity", before.centerVelocity, after.centerVelocity],
        ] as const) {
          const gap: number = Math.hypot(a.x - b.x, a.z - b.z);
          if (!(gap <= JOIN))
            jumps.push(
              `${name}: ${quantity} jumps ${gap} at ${branch.kind} ${branch.time} s`,
            );
        }
      }
    failures.push(...jumps.slice(0, 12));

    // 7. After the end the error from the standing target decays at omega K_p
    // once the pivot is free of the support: for equally spaced samples the
    // ratio of successive differences is the decay over the spacing, whatever
    // the target.
    for (const [name, span] of [
      ["one", one],
      ["late", late],
      ["two", two],
    ] as const) {
      // From the first time after the end that the pivot is free: once the
      // error has decayed enough for the unconstrained pivot to re-enter.
      let free: number = span.branches.at(-1)!.time;
      while (span.sample(free).saturated && free < span.branches.at(-1)!.time + 2)
        free += 0.05;
      const [a, b, c] = [0, 0.2, 0.4].map((t) => span.sample(free + t));
      const ratio: number =
        Math.hypot(c!.capture.x - b!.capture.x, c!.capture.z - b!.capture.z) /
        Math.hypot(b!.capture.x - a!.capture.x, b!.capture.z - a!.capture.z);
      check(
        `${name}: decay at omega K_p`,
        !a!.saturated &&
          !b!.saturated &&
          !c!.saturated &&
          close(ratio, Math.exp(-omega * 2 * 0.2), PhysicalTolerance.CONVERGED),
        `ratio ${ratio}, saturated ${[a, b, c].map((s) => s!.saturated)}`,
      );
    }

    // 8. A small push: no step.
    const small: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult =
      AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan(input(0.05, 0.1));
    check(
      "small push holds",
      small.footstep === undefined &&
        !small.branches.some((branch) => branch.kind === "trigger"),
      listed(small),
    );

    // 9. A fall: a 3 m/s push puts the capture point past any footstep the
    // reach and the quickest swing allow, so the recovery step is not viable.
    const fall: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult =
      AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan(input(3, 0.1));
    check(
      "fall premise",
      edge + (3 / omega - edge) * Math.exp(omega * (0.1 + quickest)) > reach,
    );
    check(
      "fall has no capturable step",
      fall.branches.some((branch) => branch.kind === "fall") ||
        fall.footstep?.viable === false,
      `${listed(fall)} footstep ${JSON.stringify(fall.footstep)}`,
    );

    // 10. The floor's reaction: the weight up and m omega^2 (c - cmp) across at
    // the pivot, shared among the planted feet, none on a swinging one.
    const reactions: string[] = [];
    for (const t of times) {
      const sample: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample =
        two.sample(t);
      const r = sample.reaction;
      const shares: number = Object.values(sample.loads).reduce(
        (sum: number, share: number): number => sum + share,
        0,
      );
      const swinging: string | undefined =
        sample.phase === "single"
          ? Object.keys(sample.feet).find((bone) => !(sample.loads[bone]! > 0))
          : undefined;
      if (
        !close(r.force.y, MASS * 9.81, PhysicalTolerance.ACCUMULATED) ||
        !close(
          r.force.x,
          MASS * omega * omega * (sample.center.x - sample.pivot.x),
          PhysicalTolerance.CONVERGED,
        ) ||
        !close(
          r.force.z,
          MASS * omega * omega * (sample.center.z - sample.pivot.z),
          PhysicalTolerance.CONVERGED,
        ) ||
        !close(r.point.x, sample.pivot.x, PhysicalTolerance.ROUNDING) ||
        !close(r.point.z, sample.pivot.z, PhysicalTolerance.ROUNDING) ||
        !close(shares, 1, PhysicalTolerance.ACCUMULATED) ||
        (sample.phase === "single" && swinging === undefined)
      )
        reactions.push(
          `${t.toFixed(3)} s ${sample.phase}: ${JSON.stringify({ r, loads: sample.loads })}`,
        );
    }
    failures.push(...reactions.slice(0, 6));

    // 11. Resume: the span prepared again from its stored input gives the same
    // samples bit for bit.
    const again: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult =
      AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan(input(speed, 0.15));
    check(
      "re-prepared span",
      JSON.stringify(times.map((t) => again.sample(t))) ===
        JSON.stringify(times.map((t) => two.sample(t))),
    );

    // 12. Every support count through one path: 2, 3, 4, 6 and 8 contacts, each
    // a sustained push, a recoverable one and a fall.
    for (const count of [2, 3, 4, 6, 8]) {
      const feet: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanFoot[] =
        Array.from(
          { length: count },
          (
            _,
            i: number,
          ): AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanFoot => {
            const angle: number = (2 * Math.PI * (i + 0.5)) / count;
            const x: number =
              count === 2 ? (i === 0 ? 0.1 : -0.1) : 0.3 * Math.cos(angle);
            const z: number = count === 2 ? 0 : 0.3 * Math.sin(angle);
            return {
              bone: `contact-${i}`,
              side: x >= 0 ? "left" : "right",
              frame: { origin: { x, z }, forward: { x: 0, z: 1 } },
              polygon: [
                { x: -0.05, y: -0.03 },
                { x: 0.05, y: -0.03 },
                { x: 0.05, y: 0.03 },
                { x: -0.05, y: 0.03 },
              ],
            };
          },
        );
      const front: number = Math.max(
        ...feet.map((foot): number => foot.frame.origin.z + 0.05),
      );
      for (const [outcome, velocity] of [
        ["sustained", 0.05],
        ["recover", omega * (front + 0.08)],
        ["fall", 3.5],
      ] as const) {
        const label: string = `${count} contacts, ${outcome}`;
        try {
          verifyCase(
            label,
            AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan({
              ...input(velocity, 0),
              feet,
            }),
            outcome,
          );
        } catch (error: unknown) {
          failures.push(
            `${label}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    }
    assert.deepEqual(failures, [], "disturbance span");

    /** Check one support count's outcome: its branches' order and joins. */
    function verifyCase(
      label: string,
      prepared: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult,
      outcome: "sustained" | "recover" | "fall",
    ): void {
      {
        const order: string[] = kinds(prepared);
        const consistent: boolean =
          order[0] === "push" &&
          ["end", "fall"].includes(order.at(-1)!) &&
          order.every(
            (kind: string, i: number): boolean =>
              kind !== "touchdown" || order[i - 1] === "trigger",
          ) &&
          prepared.branches.every(
            (branch, i: number): boolean =>
              i === 0 || branch.time >= prepared.branches[i - 1]!.time,
          );
        check(`${label}: branch order`, consistent, listed(prepared));
        const steps: number = order.filter((kind) => kind === "trigger").length;
        const fell: boolean =
          order.includes("fall") || prepared.footstep?.viable === false;
        if (outcome === "sustained")
          check(`${label}: no step`, steps === 0 && !fell, listed(prepared));
        else if (outcome === "recover")
          check(
            `${label}: one step, then stands`,
            order.join() === "push,trigger,touchdown,standing,end",
            listed(prepared),
          );
        else check(`${label}: falls`, fell, listed(prepared));
        for (const branch of prepared.branches.slice(1)) {
          const a: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample =
            prepared.sample(branch.time - STEP);
          const b: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample =
            prepared.sample(branch.time + STEP);
          const gap: number = Math.max(
            Math.hypot(a.capture.x - b.capture.x, a.capture.z - b.capture.z),
            Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z),
          );
          check(
            `${label}: continuous at ${branch.kind}`,
            gap <= JOIN,
            `${gap} at ${branch.time} s`,
          );
        }
      }
    }
  });
});

describe("AutoMovieEnginePhysicalBalance.assess", (): void => {
  /** How far a step's time may miss the swing's closed form, seconds. */
  const TIME: number = 1e-3;

  /** How far a step's target may miss the capture point at landing, metres. */
  const TARGET: number = 1e-3;

  /** Rounding of a step's clamped length, metres. */
  const ROUNDING: number = 1e-9;

  /**
   * `AutoMovieEnginePhysicalBalance.assess` triggers, places and times a biped's
   * recovery step by the capture-point rules, checked against their closed
   * forms:
   *
   * - Trigger (Koolen et al., Corollary 3): a capture point past the support shrunk
   *   by the inset by more than the margin asks for a step.
   * - Place and time together (Khadiv et al. 2017, III-B): the foot's middle lands
   *   where the capture point is when the new foot bears, `xi_T = u0 + (xi - u0)
   *   e^(omega T)`, u0 the remaining foot's shrunken outline's point nearest xi
   *   and T the unloading ramp, the swing and the ramp-in; the foot keeps its own
   *   side, at least as wide as it stands.
   * - Reach (Koolen et al., Eq. 25): a step is clamped to the reach, and past the
   *   one-step bound still taken, marked not viable.
   *
   * Scenarios, feet 0.1 m wide and 0.2 m long at x 0.05 to 0.15 and -0.15 to
   * -0.05, z 0 to 0.2, an inset of 2 cm and a margin of 1 cm:
   *
   * 1. A capture point 5 mm past the shrunken front edge at 0.18 m holds; 15 mm
   *    past, inside the real support, steps in the swing's time.
   * 2. At (0.02, 0, 0.27) the step lands on the capture point at landing on its own
   *    side, ahead of its start, at least the inset inside the new support, in
   *    the swing's time.
   * 3. At z = 0.34 the step is clamped to the 0.5 m reach; at z = 3 it is clamped
   *    and not viable.
   * 4. After a diagonal step the left foot steps without crossing the right; a
   *    capture point behind the feet is stepped back to; a four-support body
   *    whose capture point is at its centre holds.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes capture-point trigger, reach-limited placement, timed landing, side constraints and viability.
   * @evidence contracts/development/testing.md#behavioral-verification Assesses biped points at inset margins and beyond reach, then checks same-side, backward and four-support placement.
   * @evidence contracts/development/testing.md#independent-expectations A 5 mm excursion past the inset holds while 15 mm triggers. The exponential landing point and 0.5 m reach distinguish feasible, clamped and unviable cases.
   */
  test("`AutoMovieEnginePhysicalBalance.assess` triggers, places and times a biped's recovery step by the capture-point rules, checked against their closed forms", (): void => {
    const omega: number = Math.sqrt(S.G / S.HEIGHT);
    const biped: IAutoMoviePhysicalSupportPatch[] = [
      S.foot("left", 0.05, 0.15, 0, 0.2),
      S.foot("right", -0.15, -0.05, 0, 0.2),
    ];
    function of(bone: string): IAutoMoviePhysicalSupportPatch {
      return biped.find((support) => support.bone === bone)!;
    }
    function distance(bone: string, target: IAutoMovieVector3): number {
      return Math.hypot(
        target.x - of(bone).position.x,
        target.z - of(bone).position.z,
      );
    }

    // 1. The trigger.
    const within = S.assess(biped, { x: 0, y: 0, z: 0.185 });
    const past = S.assess(biped, { x: 0, y: 0, z: 0.195 });
    assert.ok(within.state === "supported" &&
        past.state === "recovery" &&
        past.outside === 0 &&
        past.step !== undefined &&
        Math.abs(
          past.step.duration! -
            S.swing(distance(past.step.bone, past.step.target)),
        ) < TIME, "the trigger");

    // 2. Place and time together.
    const capture: IAutoMovieVector3 = { x: 0.02, y: 0, z: 0.27 };
    const step = S.assess(biped, capture).step!;
    const moving = of(step.bone);
    const staying = biped.find((support) => support.bone !== step.bone)!;
    const xs: number[] = staying.points.map((p) => p.x);
    const zs: number[] = staying.points.map((p) => p.z);
    function clamp(v: number, lo: number, hi: number): number {
      return Math.max(lo, Math.min(hi, v));
    }
    const u0: IAutoMovieVector3 = {
      x: clamp(capture.x, Math.min(...xs) + S.INSET, Math.max(...xs) - S.INSET),
      y: 0,
      z: clamp(capture.z, Math.min(...zs) + S.INSET, Math.max(...zs) - S.INSET),
    };
    const d: number = distance(step.bone, step.target);
    const growth: number = Math.exp(
      omega * (S.SWING.ramp + S.swing(d) + S.SWING.landing),
    );
    const landing: IAutoMovieVector3 = {
      x: u0.x + (capture.x - u0.x) * growth,
      y: 0,
      z: u0.z + (capture.z - u0.z) * growth,
    };
    const side: number = Math.sign(moving.position.x - staying.position.x);
    const width: number = Math.abs(moving.position.x - staying.position.x);
    const aimed: number =
      staying.position.x +
      side * Math.max(side * (landing.x - staying.position.x), width);
    const moved: IAutoMovieVector3[] = moving.points.map((p) => ({
      x: p.x - moving.position.x + step.target.x,
      y: 0,
      z: p.z - moving.position.z + step.target.z,
    }));
    assert.ok(step.target.z > moving.position.z &&
        Math.abs(step.target.z - landing.z) < TARGET &&
        Math.abs(step.target.x - aimed) < TARGET &&
        S.inside(S.hull([...staying.points, ...moved]), landing) >=
          S.INSET - TARGET &&
        Math.abs(step.duration! - S.swing(d)) < TIME, "placed and timed together");

    // 3. The reach.
    const far = S.assess(biped, { x: 0.02, y: 0, z: 0.34 }).step!;
    const hopeless = S.assess(biped, { x: 0, y: 0, z: 3 }).step!;
    assert.ok(Math.abs(distance(far.bone, far.target) - S.REACH) < TARGET &&
        hopeless.viable === false &&
        Math.abs(distance(hopeless.bone, hopeless.target) - S.REACH) < ROUNDING, "clamped to the reach");

    // 4. Sides, back steps and holds.
    const diagonal: IAutoMoviePhysicalSupportPatch[] = [
      S.foot("left", 0.05, 0.15, 0, 0.2),
      S.foot("right", -0.28, -0.18, 0.6, 0.8),
    ];
    const crossing = S.assess(
      diagonal,
      { x: 0, y: 0, z: 0 },
      {
        center: { x: -0.11, y: S.HEIGHT, z: 0.5 },
        velocity: { x: -0.1, y: 0, z: 0.4 },
        unavailable: ["right"],
        force: true,
      },
    ).step;
    const back = S.assess(biped, { x: 0.02, y: 0, z: -0.12 }).step;
    const four: IAutoMoviePhysicalSupportPatch[] = [
      S.foot("frontLeft", 0.2, 0.3, 0.3, 0.4),
      S.foot("frontRight", -0.3, -0.2, 0.3, 0.4),
      S.foot("backLeft", 0.2, 0.3, -0.4, -0.3),
      S.foot("backRight", -0.3, -0.2, -0.4, -0.3),
    ];
    const hold = S.assess(four, { x: 0, y: 0, z: 0 }, { force: true });
    assert.ok(crossing?.bone === "left" &&
        crossing.target.x > -0.13 - ROUNDING &&
        back !== undefined &&
        back.target.z < of(back.bone).position.z &&
        hold.state === "supported" &&
        hold.step === undefined, "sides, back steps and holds");
  });
});

describe("AutoMovieEnginePhysicalBalance.retarget", (): void => {
  /** Rounding of a shared displacement and of a least violation. */
  const ROUNDING: number = 1e-9;

  /** A chosen step. */
  type Step = IAutoMoviePhysicalBalance.IResult["step"];

  /**
   * Which limb `AutoMovieEnginePhysicalBalance.assess` steps, and how `retarget`
   * keeps a committed request: among capturing steps the one whose remaining
   * supports already hold the commanded centre of pressure (Pratt et al., M2V2,
   * VII-A); a diagonal pair when no capturing single step can be unloaded at once
   * (Chen et al. 2022, Section 2.1); past every capturing step the one leaving
   * the capture point least past its new support (Khadiv et al. 2017, III-B).
   *
   * Scenarios, a biped's feet and a four-support body's at (±0.25, ±0.35):
   *
   * 1. A four-support body steps a front foot, and after it lands the other front
   *    foot.
   * 2. With the commanded centre of pressure on the left foot the right steps, and
   *    the reverse.
   * 3. A right swing 0.1 s under way keeps its side however far left the capture
   *    point lies, and lands nearer than a fresh swing.
   * 4. Past every step's reach a front foot steps, not viable, though a rear foot's
   *    remaining supports hold the centre of pressure.
   * 5. `retarget`: an unloading request keeps its own limb, keeps nothing without
   *    one, and before unloading moves to the capturing step.
   * 6. Under a forward push bearing on the front edge the right front foot steps
   *    with the back left foot, both by one forward displacement; with the centre
   *    of pressure inside the three feet the left front foot leaves, it steps
   *    alone; a pair under way is planned again as that pair; past every
   *    capturing step the choice leaves the least violation, a pair exactly when
   *    the pair's is less.
   * 7. A pair's two steps are one landed swing phase; a step armed before the pair
   *    resolved overlaps it, one armed after does not; the divergence verdict
   *    reads a growing excursion, and leaves one or no landing to capture alone.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies limb choice from remaining pressure support, committed swings, diagonal pairs and least-violation fallback.
   * @evidence contracts/development/testing.md#behavioral-verification Assesses biped and four-support stances, switches commanded pressure, and retargets before and during committed single and paired swings.
   * @evidence contracts/development/testing.md#independent-expectations The fixed contact polygons determine whether removing a limb leaves pressure supported. Explicit side, pair motion and postlanding labels distinguish viable selection from minimum residual fallback.
   */
  test("which limb `AutoMovieEnginePhysicalBalance.assess` steps, and how `retarget` keeps a committed request", (): void => {
    const biped: IAutoMoviePhysicalSupportPatch[] = [
      S.foot("left", 0.05, 0.15, 0, 0.2),
      S.foot("right", -0.15, -0.05, 0, 0.2),
    ];
    const four: IAutoMoviePhysicalSupportPatch[] = [
      S.foot("frontLeft", 0.2, 0.3, 0.3, 0.4),
      S.foot("frontRight", -0.3, -0.2, 0.3, 0.4),
      S.foot("backLeft", 0.2, 0.3, -0.4, -0.3),
      S.foot("backRight", -0.3, -0.2, -0.4, -0.3),
    ];

    // 1. Front feet in turn.
    const ahead: IAutoMovieVector3 = { x: 0, y: 0, z: 0.45 };
    const first: Step = S.assess(four, ahead).step;
    const next: Step =
      first === undefined
        ? undefined
        : S.assess(four, ahead, { recent: first.bone }).step;
    assert.ok(first !== undefined &&
        first.bone.startsWith("front") &&
        next !== undefined &&
        next.bone.startsWith("front") &&
        next.bone !== first.bone, "front feet in turn");

    // 2. The unloaded foot steps.
    function unloaded(pressure: IAutoMovieVector3): string | undefined {
      return S.assess(biped, { x: 0.02, y: 0, z: 0.3 }, { pressure }).step?.bone;
    }
    assert.deepEqual([unloaded({ x: 0.1, y: 0, z: 0.1 }), unloaded({ x: -0.1, y: 0, z: 0.1 })], ["right", "left"], "the unloaded foot");

    // 3. A swing under way.
    function inFlight(elapsed: number, x: number): Step {
      return S.assess(
        biped,
        { x, y: 0, z: 0.3 },
        {
          unavailable: ["left"],
          swing: { ...S.SWING, ramp: 0, time: elapsed },
          force: true,
        },
      ).step;
    }
    const kept: Step = inFlight(0.1, 0.3);
    const fresh: Step = inFlight(0, 0.02);
    const late: Step = inFlight(0.1, 0.02);
    assert.ok(kept?.bone === "right" &&
        kept.target.x <= -0.1 + ROUNDING &&
        fresh !== undefined &&
        late !== undefined &&
        Math.hypot(late.target.x + 0.1, late.target.z - 0.1) <
          Math.hypot(fresh.target.x + 0.1, fresh.target.z - 0.1), "a swing under way");

    // 4. Past every reach.
    const beyond: Step = S.assess(
      four,
      { x: 0, y: 0, z: 3 },
      {
        pressure: { x: 0, y: 0, z: 0.38 },
      },
    ).step;
    assert.ok(beyond !== undefined &&
        beyond.viable === false &&
        beyond.bone.startsWith("front"), "past every reach");

    // 5. retarget.
    const own: NonNullable<Step> = {
      bone: "front-right",
      target: { x: -0.4, y: 0, z: 0.8 },
      duration: 0.3,
      viable: false,
    };
    const better: NonNullable<Step> = {
      bone: "front-left",
      target: { x: 0.4, y: 0, z: 0.8 },
      duration: 0.3,
      viable: true,
    };
    assert.deepEqual([
        AutoMovieEnginePhysicalBalance.retarget({
          unloading: true,
          own,
          best: better,
        })?.bone,
        AutoMovieEnginePhysicalBalance.retarget({
          unloading: true,
          best: better,
        }),
        AutoMovieEnginePhysicalBalance.retarget({
          unloading: false,
          own,
          best: better,
        })?.bone,
      ], [own.bone, undefined, better.bone], "retarget");

    // 6. Pairs.
    function forward(
      pressure: IAutoMovieVector3,
      extra: Partial<IAutoMoviePhysicalBalance.IAssessInput> = {},
    ): Step {
      return S.assess(four, { x: 0.02, y: 0, z: 0.42 }, { pressure, ...extra })
        .step;
    }
    function moved(bone: string, target: IAutoMovieVector3): IAutoMovieVector3 {
      const support = four.find((candidate) => candidate.bone === bone)!;
      return {
        x: target.x - support.position.x,
        y: 0,
        z: target.z - support.position.z,
      };
    }
    const paired: Step = forward({ x: 0, y: 0, z: 0.38 });
    const lead: IAutoMovieVector3 | undefined =
      paired === undefined ? undefined : moved(paired.bone, paired.target);
    const partner: IAutoMovieVector3 | undefined =
      paired?.pair === undefined
        ? undefined
        : moved(paired.pair.bone, paired.pair.target);
    const single: Step = forward({ x: -0.1, y: 0, z: 0.1 });
    const flying: Step = forward(
      { x: -0.1, y: 0, z: 0.1 },
      {
        pair: ["frontLeft", "backRight"],
        unavailable: ["frontRight", "backLeft"],
        swing: { ...S.SWING, ramp: 0, time: 0.1 },
        force: true,
      },
    );
    assert.ok(paired?.bone === "frontRight" &&
        paired.pair?.bone === "backLeft" &&
        paired.viable === true &&
        lead !== undefined &&
        partner !== undefined &&
        Math.hypot(lead.x - partner.x, lead.z - partner.z) < ROUNDING &&
        lead.z > 0 &&
        single?.bone === "frontLeft" &&
        single.pair === undefined &&
        flying?.bone === "frontLeft" &&
        flying.pair?.bone === "backRight", "a diagonal pair");
    function hopeless(
      extra: Partial<IAutoMoviePhysicalBalance.IAssessInput> = {},
    ): Step {
      return forward(
        { x: 0, y: 0, z: 0.38 },
        { center: { x: 0.02, y: S.HEIGHT, z: 1.2 }, ...extra },
      );
    }
    const bones: string[] = four.map((support) => support.bone);
    const best: Step = bones
      .map(
        (bone: string): Step =>
          hopeless({ unavailable: bones.filter((other) => other !== bone) }),
      )
      .filter((step: Step): boolean => step !== undefined)
      .sort((a, b) => (a!.violation ?? Infinity) - (b!.violation ?? Infinity))[0];
    const diagonalOf: Record<string, string> = {
      frontLeft: "backRight",
      backRight: "frontLeft",
      frontRight: "backLeft",
      backLeft: "frontRight",
    };
    const pairedAlone: Step =
      best === undefined
        ? undefined
        : hopeless({ pair: [best.bone, diagonalOf[best.bone]!], force: true });
    const least: number = Math.min(
      best?.violation ?? Infinity,
      pairedAlone?.violation ?? Infinity,
    );
    const chosen: Step = hopeless();
    assert.ok(chosen !== undefined &&
        chosen.viable === false &&
        Math.abs((chosen.violation ?? Infinity) - least) < ROUNDING &&
        (pairedAlone?.violation ?? Infinity) < (best?.violation ?? Infinity) ===
          (chosen.pair !== undefined), "the least violation");

    // 7. Swing phases and divergence.
    function swung(
      bone: string,
      start: number,
      resolved?: number,
    ): IAutoMoviePhysicalRecoveryState["steps"][number] {
      return {
        bone,
        kind: "swing",
        start,
        end: start + 0.3,
        from: { point: [0, 0], yaw: 0, pitch: 0, clearance: 0 },
        to: { point: [0, 0.3], yaw: 0, pitch: 0, clearance: 0 },
        ...(resolved === undefined
          ? {}
          : { resolved: { time: resolved, status: "landed" as const } }),
      };
    }
    const pair = [swung("frontLeft", 1, 1.3), swung("backRight", 1, 1.35)];
    const early = [...pair, swung("frontRight", 1.32, 1.6)];
    assert.deepEqual([
        PhysicalDisturbance.phases(pair).length,
        PhysicalDisturbance.landed(pair),
        PhysicalDisturbance.overlaps(pair).length,
        PhysicalDisturbance.overlaps(early).join(),
        PhysicalDisturbance.landed(early),
        PhysicalDisturbance.overlaps([...pair, swung("frontRight", 1.35, 1.6)])
          .length,
        PhysicalDisturbance.diverging([0.1, 0.2, 0.35]),
        PhysicalDisturbance.diverging([0.3, 0.1]),
        PhysicalDisturbance.diverging([0.2]),
        PhysicalDisturbance.diverging([]),
      ], [1, 1, 0, "1", 2, 0, true, false, true, true], "swing phases and divergence");
  });
});
