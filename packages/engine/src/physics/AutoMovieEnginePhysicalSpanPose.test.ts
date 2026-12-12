import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalRecoveryState,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEnginePhysicalBalance,
  type AutoMovieEnginePhysicalBalanceTypes,
  AutoMovieEnginePhysicalSpanPose,
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
  type IAutoMovieEnginePhysicalBinding,
} from "../index";
import {
  PhysicalDisturbance,
} from "../internal/test/engine/PhysicalDisturbance";
import {
  PhysicalModelFixtures,
} from "../internal/test/engine/PhysicalModelFixtures";

/**
 * How far a span pose's joint, target or planted foot may stand from where it
 * belongs, metres: a millimetre, the support rows' own convergence.
 */
const PLACE: number = 1e-3;

describe("AutoMovieEnginePhysicalSpanPose.preparePose", (): void => {
  /**
   * A body's pose synthesized from its push response
   * (`AutoMovieEnginePhysicalSpanPose`) is one rigid body chain standing on the
   * response's feet: the four-support primitive standing on two diagonal
   * supports, its 0.24 x 0.2 m boxes, pushed forward at 2 m/s, the capture point
   * past their front edge, the response prepared from its own feet, centre of
   * mass and omega, sampled through the swing.
   *
   * Scenarios:
   *
   * 1. Forward kinematics: at every sample every joint's two anchors, its parent
   *    frame on the parent's pose and its child frame on the child's, meet within
   *    a millimetre.
   * 2. Feet: each foot's endpoint lies at the response's place for it within a
   *    millimetre: the swing foot on its curve, the stance foot where it stands.
   * 3. Planted: the stance foot's endpoint does not move through the swing.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines reconstructed joint anchors and planned support endpoints during a prepared push response.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares a pushed four-support model standing on diagonal feet and checks each sampled joint and support through its swing.
   * @evidence contracts/development/testing.md#independent-expectations Both transformed joint anchors must meet within 1 mm, and the planned swing and planted goal set the foot coordinates independently of the generated chain.
   */
  test("a body's pose synthesized from its push response (`AutoMovieEnginePhysicalSpanPose`) is one rigid body chain standing on the response's feet", (): void => {
    const subject: PhysicalDisturbance.ISubject = PhysicalDisturbance.planted(
      PhysicalModelFixtures.quadrupod(),
      { "support-0": ["support-0"], "support-3": ["support-3"] },
    );
    const body = subject.body();
    const limbs = body.balance!.pattern.limbs;
    const goals: Record<string, IAutoMovieSamplePhysicalTarget.IResult> =
      Object.fromEntries(
        Object.entries(subject.targets).map(([bone, pose]) => [
          bone,
          {
            pose,
            velocity: { x: 0, y: 0, z: 0 },
            angularVelocity: { x: 0, y: 0, z: 0 },
          },
        ]),
      );
    function endpoint(
      poses: Record<string, IAutoMovieSamplePhysicalTarget.IResult>,
      bone: string,
    ): IAutoMovieVector3 {
      return AutoMovieEnginePhysics.preparePhysicalSupportPoint(
        limbs.find((limb) => limb.bone === bone)!.localPoint,
      )(poses[bone]!.pose);
    }
    const center: IAutoMovieVector3 = PhysicalDisturbance.centerOf(
      subject.profile,
      subject.targets,
    );
    const omega: number = PhysicalDisturbance.omegaOf(subject);
    const placed = limbs.map((limb) => endpoint(goals, limb.bone));
    const middle: number = (placed[0]!.x + placed[1]!.x) / 2;
    const span: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanResult =
      AutoMovieEnginePhysicalBalance.prepareDisturbanceSpan({
        seconds: 0.2,
        center,
        velocity: { x: 0, y: 0, z: 2 },
        omega,
        mass: subject.profile.mass,
        gravity: 9.81,
        feet: limbs.map(
          (
            limb,
            i: number,
          ): AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanFoot => ({
            bone: limb.bone,
            side: placed[i]!.x > middle ? "left" : "right",
            frame: {
              origin: { x: placed[i]!.x, z: placed[i]!.z },
              forward: { x: 0, z: 1 },
            },
            polygon: [
              { x: -0.1, y: -0.12 },
              { x: 0.1, y: -0.12 },
              { x: 0.1, y: 0.12 },
              { x: -0.1, y: 0.12 },
            ],
          }),
        ),
        authored: {
          position: { x: center.x, z: center.z },
          velocity: { x: 0, z: 0 },
        },
        maximumStep: 0.6,
        reactionSeconds: 0,
        floor: 0,
      });
    const trigger = span.branches.find((branch) => branch.kind === "trigger");
    const touchdown = span.branches.find((branch) => branch.kind === "touchdown");
    assert.ok(!!trigger && !!touchdown, "the push steps");
    if (!trigger || !touchdown) return;
    const failures: string[] = [];
    const stance: string = limbs.find((limb) => limb.bone !== trigger.bone)!.bone;
    let planted: IAutoMovieVector3 | undefined;
    const poseAt = AutoMovieEnginePhysicalSpanPose.preparePose(body);
    for (const share of [0.1, 0.4, 0.7, 0.95]) {
      const t: number = trigger.time + share * (touchdown.time - trigger.time);
      const sample: AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample =
        span.sample(t);
      const sampled = poseAt(goals, sample);
      assert(sampled.success);
      const pose = sampled.value;
      for (const joint of subject.profile.joints) {
        const parent = pose[joint.parent];
        const child = pose[joint.child];
        if (!parent || !child) continue;
        const gap: number = AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            AutoMovieEnginePhysics.preparePhysicalSupportPoint(
              joint.parentFrame.position,
            )(parent.pose),
            AutoMovieEnginePhysics.preparePhysicalSupportPoint(
              joint.childFrame.position,
            )(child.pose),
          ),
        );
        if (gap > PLACE)
          failures.push(
            `${t.toFixed(3)} s: ${joint.parent}-${joint.child} anchors ${gap} m apart`,
          );
      }
      for (const limb of limbs) {
        const at: IAutoMovieVector3 = endpoint(pose, limb.bone);
        const goal: IAutoMovieVector3 = sample.feet[limb.bone]!;
        const miss: number = Math.hypot(at.x - goal.x, at.z - goal.z);
        if (miss > PLACE)
          failures.push(
            `${t.toFixed(3)} s: ${limb.bone} ${miss} m off its place`,
          );
      }
      const foot: IAutoMovieVector3 = endpoint(pose, stance);
      if (
        planted &&
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(foot, planted),
        ) > PLACE
      )
        failures.push(`${t.toFixed(3)} s: the stance foot ${stance} moved`);
      planted ??= foot;
    }
    assert.deepEqual(failures, [], "span pose");
  });
});

describe("AutoMovieEnginePhysicalSpanPose.prepareAdmissible", (): void => {
  /**
   * A body is handed from physics to its push response only when its joints hold
   * together (`AutoMovieEnginePhysicalSpanPose.admissible`): every joint's two
   * anchors, its parent frame on the parent's pose and its child frame on the
   * child's, within the handoff's linear error of each other, the envelope an
   * ownership return starts inside (`assertPhysicalReturnPath`).
   *
   * Scenarios, a thigh and shank joined at a knee 0.45 m below the thigh's
   * origin:
   *
   * 1. Anchors that meet are admissible under a 1 mm limit.
   * 2. A shank 2 mm off the knee is not admissible under 1 mm, and is under 3 mm:
   *    the boundary is the limit itself.
   * 3. A joint whose child has no pose is skipped.
   * 4. A rotation of the thigh about its own origin carries the knee: the shank left
   *    behind is not admissible, the one moved with it is.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes geometry admission before handoff, including missing child poses and transformed parent anchors.
   * @evidence contracts/development/testing.md#behavioral-verification Tests a two-link knee with matching or separated anchors and rotates its parent while either carrying the child or leaving it behind.
   * @evidence contracts/development/testing.md#independent-expectations A 2 mm gap fails the 1 mm limit and passes 3 mm. Rotating about the thigh origin moves its offset knee and requires the actual shank origin to follow.
   */
  test("a body is handed from physics to its push response only when its joints hold together (`AutoMovieEnginePhysicalSpanPose.admissible`)", (): void => {
    const knee: IAutoMoviePhysicalJoint = {
      id: "knee",
      parent: "thigh",
      child: "shank",
      parentFrame: {
        position: { x: 0, y: -0.45, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      childFrame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      axes: [],
    };
    function pose(
      x: number,
      y: number,
      z: number,
      rotation: IAutoMovieRigidTransform["rotation"] = { x: 0, y: 0, z: 0, w: 1 },
    ): IAutoMovieRigidTransform {
      return { position: { x, y, z }, rotation };
    }
    function admissible(
      poses: Record<string, IAutoMovieRigidTransform>,
      limit: number,
    ): boolean {
      return AutoMovieEnginePhysicalSpanPose.prepareAdmissible(
        [knee],
        ["thigh", "shank"],
        limit,
      )([poses.thigh, poses.shank]);
    }

    // 1. Meeting anchors.
    assert.ok(admissible({ thigh: pose(0, 1, 0), shank: pose(0, 0.55, 0) }, 0.001), "meeting anchors");
    // 2. The limit is the boundary.
    const apart = { thigh: pose(0, 1, 0), shank: pose(0.002, 0.55, 0) };
    assert.ok(!admissible(apart, 0.001), "2 mm under 1 mm");
    assert.ok(admissible(apart, 0.003), "2 mm under 3 mm");
    // 3. A missing pose is skipped.
    assert.ok(admissible({ thigh: pose(0, 1, 0) }, 0.001), "missing pose");
    // 4. A rotated thigh carries the knee: 90 degrees about z moves it from
    // (0, 0.55, 0) to (0.45, 1, 0).
    const turned = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
    assert.ok(!admissible(
        { thigh: pose(0, 1, 0, turned), shank: pose(0, 0.55, 0) },
        0.001,
      ), "shank left behind");
    assert.ok(admissible(
        { thigh: pose(0, 1, 0, turned), shank: pose(0.45, 1, 0) },
        0.001,
      ), "shank carried");
  });
});

describe("AutoMovieEnginePhysicalSpanPose.preparePlay", (): void => {
  /**
   * A disturbance response is prepared once and held by its owner
   * (`AutoMovieEnginePhysicalSpanPose.play`):
   *
   * 1. Over a span's substeps the binding holds one prepared response, the same
   *    object at every substep, as the recovery state's recorded inputs keep
   *    their identity.
   * 2. A restore, which clones the state, prepares it once again: a new response on
   *    the first substep after, then that one held, sampling the same values.
   * 3. Before the push and after the response settles, nothing plays.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Documents one prepared response per ownership span, re-preparation after restore and the time window where it plays.
   * @evidence contracts/development/testing.md#behavioral-verification Reads consecutive substeps of the same binding, restores cloned recovery state and samples before push and after settlement.
   * @evidence contracts/development/testing.md#independent-expectations Prepared response identity is stable across normal ticks. A restored response has a fresh identity with equal samples, and outside the response window playback is absent.
   */
  test("a disturbance response is prepared once and held by its owner (`AutoMovieEnginePhysicalSpanPose.play`)", (): void => {
    const failures: string[] = [];
    function sole(x: number) {
      return {
        origin: { x, z: 0 },
        forward: { x: 0, z: 1 },
      };
    }
    const polygon = [
      { x: -0.12, y: -0.05 },
      { x: 0.12, y: -0.05 },
      { x: 0.12, y: 0.05 },
      { x: -0.12, y: 0.05 },
    ];
    const state: IAutoMoviePhysicalRecoveryState = {
      last: "supported",
      steps: [],
      offsets: {},
      span: {
        time: 1,
        center: { x: 0, y: 0.9, z: 0 },
        velocity: { x: 0, y: 0, z: 0.3 },
        omega: Math.sqrt(9.81 / 0.9),
        mass: 70,
        gravity: 9.81,
        feet: [
          { bone: "left", side: "left", frame: sole(0.1), polygon },
          { bone: "right", side: "right", frame: sole(-0.1), polygon },
        ],
        authored: { position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 } },
        maximumStep: 0.6,
        floor: 0,
      },
    };
    // A binding without actual poses: the response is handable at once.
    const bound: Pick<
      IAutoMovieEnginePhysicalBinding,
      "ids" | "bones" | "spans" | "segments"
    > = {
      ids: ["body"],
      bones: [[]],
      spans: [],
      segments: [[]],
    };
    const body: Parameters<
      typeof AutoMovieEnginePhysicalSpanPose.preparePlay
    >[1] = {
      id: "body",
      profile: { joints: [] },
    };
    const play = AutoMovieEnginePhysicalSpanPose.preparePlay(bound, body);
    const dt: number = 1 / 3840;

    // 1. One prepared response held over the substeps.
    assert.equal(play(state, 1), undefined, "before the push");
    play(state, 1 + dt);
    const first = bound.spans[0];
    for (let i: number = 2; i < 64; ++i) {
      play({ ...state }, 1 + i * dt);
      if (bound.spans[0] !== first)
        failures.push(`prepared again at substep ${i}`);
    }

    // 2. A restore prepares it once again, then holds that one.
    const restored: IAutoMoviePhysicalRecoveryState = structuredClone(state);
    const before = play(state, 1 + 64 * dt);
    const after = play(restored, 1 + 64 * dt);
    const second = bound.spans[0];
    if (second === first) failures.push("a restore was not prepared again");
    play(restored, 1 + 65 * dt);
    if (bound.spans[0] !== second)
      failures.push("the restored response was prepared again");
    assert.deepEqual(after, before, "restored sample");

    // 3. Nothing plays once the response has settled.
    const until: number = second!.span.end;
    if (play(restored, until + dt) !== undefined)
      failures.push("a settled response still plays");
    assert.deepEqual(failures, [], "span hold");
  });
});
