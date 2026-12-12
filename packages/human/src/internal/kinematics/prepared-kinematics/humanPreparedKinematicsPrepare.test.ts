import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  AutoMovieQuaternionTuple,
  AutoMovieVector3Tuple,
  IAutoMovieHumanBonePlacement,
  IAutoMovieHumanJointCentres,
  IAutoMovieHumanNeutral,
  IAutoMovieHumanPose,
  IAutoMovieHumanPoseProjection,
  IAutoMovieHumanPreparedKinematics,
} from "@automovie/interface";

import { humanPreparedKinematicsPrepare } from "./humanPreparedKinematicsPrepare";

test("rebinds only a demanded joint whose pose or parent changed", () => {
  const { prepared, turns } = body(0.001);
  const chest = prepared.select(["chest", "chest"]);
  const first = prepared.evaluate({}, true, chest);
  near(Object.values(placement(first).position), [0.1, 1.3, 0.2]);
  near(Object.values(placement(first).rotation), [0, 0, 0, 1]);
  const firstPass = ["hips", "spine", "chest"];
  assert.deepEqual(turns.reads, firstPass);

  placement(first).position.x = 9;
  const repeated = prepared.evaluate({}, true, chest);
  near(Object.values(placement(repeated).position), [0.1, 1.3, 0.2]);
  assert.deepEqual(
    turns.reads,
    firstPass,
    "equivalent poses reuse bound placements",
  );

  const outside = prepared.evaluate(
    { legs: { left: { hip: { rotation: -60 } }, right: {} } },
    true,
    chest,
  );
  assert.deepEqual(outside.posed, repeated.posed);
  assert.deepEqual(outside.clamped, [
    { path: "legs.left.hip.rotation", requested: -60, applied: -45 },
  ]);
  assert.deepEqual(turns.reads, firstPass);

  const pose: IAutoMovieHumanPose = { spine: { lumbar: { flexion: 30 } } };
  const bent = prepared.evaluate(pose, true, chest);
  // At 30 degrees, the upright 20 cm chest offset moves 10 cm forward.
  near(Object.values(placement(bent).position), [0.2, 1.1 + Math.sqrt(3) / 10, 0.2]);
  near(Object.values(placement(bent).rotation), [
    0,
    0,
    -Math.sin(Math.PI / 12),
    Math.cos(Math.PI / 12),
  ]);
  const secondPass = [...firstPass, "spine", "chest"];
  assert.deepEqual(turns.reads, secondPass);

  const sameBent = prepared.evaluate(
    { spine: { lumbar: { flexion: 30 } } },
    true,
    chest,
  );
  assert.deepEqual(sameBent, bent);
  assert.deepEqual(turns.reads, secondPass);

  pose.spine!.lumbar!.flexion = 0;
  assert.deepEqual(prepared.evaluate(pose, true, chest), repeated);
  assert.deepEqual(turns.reads, [...secondPass, "spine", "chest"]);
});

test("owns placement reuse separately for preparations with different scales", () => {
  const first = body(0.001);
  const second = body(0.002);
  const demandFirst = first.prepared.select(["chest"]);
  const demandSecond = second.prepared.select(["chest"]);

  const small = first.prepared.evaluate({}, false, demandFirst);
  const large = second.prepared.evaluate({}, false, demandSecond);
  near(Object.values(placement(small).position), [0.1, 1.3, 0.2]);
  near(Object.values(placement(large).position), [0.2, 2.6, 0.4]);
  assert.deepEqual(first.prepared.evaluate({}, false, demandFirst), small);
  assert.deepEqual(second.prepared.evaluate({}, false, demandSecond), large);
  assert.deepEqual(first.turns.reads, ["hips", "spine", "chest"]);
  assert.deepEqual(second.turns.reads, ["hips", "spine", "chest"]);
});

test("prepares the joint frames once and none while sampling in any order", () => {
  const fixture = body(0.001);
  const prepared: number = fixture.directions.reads;
  // Each joint's direction is read at least once to build its frame.
  assert(prepared >= fixture.joints.length);

  const chest = fixture.prepared.select(["chest"]);
  const leg = fixture.prepared.select(["leftUpperLeg"]);
  const poses: IAutoMovieHumanPose[] = [
    {},
    { spine: { lumbar: { flexion: 30 } } },
    { legs: { left: { hip: { flexion: 45 } }, right: {} } },
  ];
  // Repeated, reversed, then shuffled and interleaved across selections.
  const reads: IRead[] = [
    ...poses.map((pose): IRead => [pose, chest]),
    ...poses.map((pose): IRead => [pose, chest]),
    ...[...poses].reverse().map((pose): IRead => [pose, leg]),
    [poses[1]!, undefined],
    [poses[0]!, leg],
    [poses[2]!, chest],
    [poses[1]!, leg],
    [poses[0]!, undefined],
  ];
  const outputs = reads.map(([pose, selection]) =>
    fixture.prepared.evaluate(pose, true, selection),
  );
  assert.equal(fixture.directions.reads, prepared);

  // The same reads from fresh preparations give the same placements.
  for (const [index, [pose, selection]] of reads.entries()) {
    const fresh = body(0.001);
    const names = selection === undefined ? undefined : [...selection.output];
    assert.deepEqual(
      fresh.prepared.evaluate(
        pose,
        true,
        names === undefined ? undefined : fresh.prepared.select(names),
      ),
      outputs[index],
    );
  }

  // Controlled reproduction: preparing per read repeats the whole frame work.
  const repeated = body(0.001);
  const once: number = repeated.directions.reads;
  for (const pose of poses)
    humanPreparedKinematicsPrepare(repeated.joints, repeated.neutral, 0.001, 1)
      .evaluate(pose, true);
  assert.equal(repeated.directions.reads, once * (1 + poses.length));
});

test("invalidates and reuses coupled shoulder-lift, forearm-hand twist, and jaw-translation caches bit-exactly", () => {
  const fixture = coupledBody(0.001);
  const armAndJaw = fixture.prepared.select(["leftHand", "leftScapula", "jaw"]);

  function assertBitExactAgainstFresh(pose: IAutoMovieHumanPose): IAutoMovieHumanPoseProjection {
    const actual: IAutoMovieHumanPoseProjection = fixture.prepared.evaluate(pose, true, armAndJaw);
    const fresh = coupledBody(0.001);
    const expected: IAutoMovieHumanPoseProjection = fresh.prepared.evaluate(
      pose,
      true,
      fresh.prepared.select(["leftHand", "leftScapula", "jaw"]),
    );
    assert.deepEqual(actual.clamped, expected.clamped);
    assert.equal(actual.posed.length, expected.posed.length);
    for (let i: number = 0; i < actual.posed.length; ++i) {
      const a = actual.posed[i]!;
      const e = expected.posed[i]!;
      assert.equal(a.bone, e.bone);
      for (const axis of ["x", "y", "z"] as const)
        assert.ok(Object.is(a.position[axis], e.position[axis]), `${a.bone}.position.${axis}`);
      for (const axis of ["x", "y", "z", "w"] as const)
        assert.ok(Object.is(a.rotation[axis], e.rotation[axis]), `${a.bone}.rotation.${axis}`);
    }
    return actual;
  }

  // Initial evaluation populates cache for all ancestors of leftHand, leftScapula, and jaw.
  assertBitExactAgainstFresh({});
  const initialReads: number = fixture.turns.reads.length;
  assert.ok(initialReads > 0);

  // Repeated empty pose hits local+world caches with zero turn rebinds.
  assertBitExactAgainstFresh({});
  assert.equal(fixture.turns.reads.length, initialReads);

  // Elevating leftUpperArm past SETTING (30 deg) activates scapulohumeral lift and scapula return quaternion.
  const liftedPose: IAutoMovieHumanPose = {
    arms: { left: { shoulder: { abduction: 90 } }, right: {} },
  };
  const lifted = assertBitExactAgainstFresh(liftedPose);
  const afterLift: number = fixture.turns.reads.length;
  assert.ok(afterLift > initialReads);
  // Repeating lifted pose hits cache (sameBack matches componentwise) with zero extra turn reads.
  assertBitExactAgainstFresh({ arms: { left: { shoulder: { abduction: 90 } }, right: {} } });
  assert.equal(fixture.turns.reads.length, afterLift);

  // Forearm pronation couples into leftHand via handTwist even when wrist channels are zero.
  const pronatedPose: IAutoMovieHumanPose = {
    arms: { left: { shoulder: { abduction: 90 }, forearm: { pronation: 45 } }, right: {} },
  };
  const pronated = assertBitExactAgainstFresh(pronatedPose);
  const afterPronation: number = fixture.turns.reads.length;
  assert.deepEqual(
    fixture.turns.reads.slice(afterLift),
    ["leftLowerArm", "leftHand"],
    "only forearm and coupled hand rebind when shoulder stays unchanged",
  );
  // Hand rotation must change under forearm pronation.
  assert.notDeepEqual(
    pronated.posed.find((p) => p.bone === "leftHand")!.rotation,
    lifted.posed.find((p) => p.bone === "leftHand")!.rotation,
  );
  // Repeating pronated pose does zero turn reads.
  assertBitExactAgainstFresh({
    arms: { left: { shoulder: { abduction: 90 }, forearm: { pronation: 45 } }, right: {} },
  });
  assert.equal(fixture.turns.reads.length, afterPronation);

  // Jaw protrusion/lateral excursion shifts jaw translation without changing rotation.
  const jawRestPos = pronated.posed.find((p) => p.bone === "jaw")!.position;
  const jawMoved = assertBitExactAgainstFresh({
    arms: { left: { shoulder: { abduction: 90 }, forearm: { pronation: 45 } }, right: {} },
    head: { jaw: { protrusion: 6, lateralExcursion: -4 } },
  });
  assert.deepEqual(
    fixture.turns.reads.slice(afterPronation),
    ["jaw"],
    "only jaw rebinds when only jaw translation changes",
  );
  const jawShiftedPos = jawMoved.posed.find((p) => p.bone === "jaw")!.position;
  near(
    [
      jawShiftedPos.x - jawRestPos.x,
      jawShiftedPos.y - jawRestPos.y,
      jawShiftedPos.z - jawRestPos.z,
    ],
    [0.006, 0, -0.004],
  );

  // Returning to rest invalidates shoulder lift, handTwist, and jaw translation cleanly with zero stale leakage.
  assertBitExactAgainstFresh({});
});

/** One sampled pose with its optional bone selection. */
type IRead = [
  IAutoMovieHumanPose,
  IAutoMovieHumanPreparedKinematics.ISelection | undefined,
];

interface IFixture {
  prepared: IAutoMovieHumanPreparedKinematics.IPrepared;
  turns: ObservedTurns;
  joints: IAutoMovieHumanJointCentres.IJoint[];
  neutral: IAutoMovieHumanNeutral.IOutput;
  directions: { reads: number };
}

function body(scale: number): IFixture {
  const directions: { reads: number } = { reads: 0 };
  const joints: IAutoMovieHumanJointCentres.IJoint[] = [
    joint("hips", null, [100, 1000, 200], [100, 1100, 200], directions),
    joint("spine", "hips", [100, 1100, 200], [100, 1300, 200], directions),
    joint("chest", "spine", [100, 1300, 200], [100, 1450, 200], directions),
    joint("leftUpperLeg", "hips", [100, 900, 300], [100, 500, 300], directions),
  ];
  const turns: ObservedTurns = new ObservedTurns(
    joints.map(({ bone }): [string, AutoMovieQuaternionTuple] => [bone, [0, 0, 0, 1]]),
  );
  const neutral: IAutoMovieHumanNeutral.IOutput = {
    joints,
    turns,
    resting: new Map(),
    forearms: new Map(),
  };
  return {
    prepared: humanPreparedKinematicsPrepare(joints, neutral, scale, 1),
    turns,
    joints,
    neutral,
    directions,
  };
}

/** Fixture including shoulder/scapula/arm/hand and head/jaw chains for coupled cache checks. */
function coupledBody(scale: number): IFixture {
  const directions: { reads: number } = { reads: 0 };
  const joints: IAutoMovieHumanJointCentres.IJoint[] = [
    joint("hips", null, [0, 1000, 0], [0, 1100, 0], directions),
    joint("spine", "hips", [0, 1100, 0], [0, 1250, 0], directions),
    joint("chest", "spine", [0, 1250, 0], [0, 1450, 0], directions),
    joint("neck", "chest", [0, 1450, 0], [0, 1550, 0], directions),
    joint("head", "neck", [0, 1550, 0], [0, 1700, 0], directions),
    joint("jaw", "head", [40, 1580, 0], [90, 1540, 0], directions),
    joint("leftShoulder", "chest", [0, 1420, 60], [0, 1420, 180], directions),
    joint("leftScapula", "leftShoulder", [-20, 1400, 120], [-20, 1320, 120], directions),
    joint("leftUpperArm", "leftShoulder", [0, 1420, 180], [0, 1120, 180], directions),
    joint("leftLowerArm", "leftUpperArm", [0, 1120, 180], [0, 860, 180], directions),
    joint("leftHand", "leftLowerArm", [0, 860, 180], [0, 760, 180], directions),
    joint("leftIndexProximal", "leftHand", [30, 770, 180], [30, 720, 180], directions),
    joint("leftMiddleProximal", "leftHand", [0, 765, 180], [0, 710, 180], directions),
    joint("leftLittleProximal", "leftHand", [-30, 775, 180], [-30, 730, 180], directions),
  ];
  const turns: ObservedTurns = new ObservedTurns(
    joints.map(({ bone }): [string, AutoMovieQuaternionTuple] => [bone, [0, 0, 0, 1]]),
  );
  const neutral: IAutoMovieHumanNeutral.IOutput = {
    joints,
    turns,
    resting: new Map(),
    forearms: new Map(),
  };
  return {
    prepared: humanPreparedKinematicsPrepare(joints, neutral, scale, 1),
    turns,
    joints,
    neutral,
    directions,
  };
}

/** A joint whose direction target counts its reads. */
function joint(
  bone: string,
  parent: string | null,
  position: AutoMovieVector3Tuple,
  toward: AutoMovieVector3Tuple,
  directions: { reads: number },
): IAutoMovieHumanJointCentres.IJoint {
  return {
    bone,
    parent,
    position,
    get toward(): AutoMovieVector3Tuple {
      ++directions.reads;
      return toward;
    },
    radius: 20,
    tip: toward,
  };
}

class ObservedTurns extends Map<string, AutoMovieQuaternionTuple> {
  readonly reads: string[] = [];

  public override get(bone: string): AutoMovieQuaternionTuple | undefined {
    this.reads.push(bone);
    return super.get(bone);
  }
}

function placement(
  projection: IAutoMovieHumanPoseProjection,
): IAutoMovieHumanBonePlacement {
  assert.deepEqual(projection.posed.map(({ bone }) => bone), ["chest"]);
  return projection.posed[0]!;
}

function near(actual: readonly number[], expected: readonly number[]): void {
  assert.equal(actual.length, expected.length);
  for (const [index, value] of expected.entries())
    assert(
      Math.abs(actual[index]! - value) <= 1e-12,
      `${actual} differs from ${expected}`,
    );
}
