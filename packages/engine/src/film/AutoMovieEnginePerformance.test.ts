import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, it, test } from "vitest";
import {
  AutoMovieGestureKind,
  AutoMovieHumanoidBone,
  type AutoMovieInteractionEventKind,
  IAutoMovieActionCall,
  type IAutoMovieActionSynthesizer,
  IAutoMovieActionTarget,
  type IAutoMovieActorContext,
  IAutoMovieAngleRange,
  type IAutoMovieBeatEndActorState,
  type IAutoMovieBeatEndState,
  IAutoMovieBone,
  IAutoMovieGait,
  IAutoMovieInteractionEvent,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMovieKeyframe,
  IAutoMovieLaunchAction,
  type IAutoMovieLaunchResult,
  IAutoMovieMotion,
  IAutoMoviePose,
  type IAutoMovieQuaternion,
  IAutoMovieReactAction,
  IAutoMovieSkeleton,
  type IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineAir,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionClip,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineMotionValidation,
  AutoMovieEnginePerformance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineShot,
  AutoMovieEngineTransform,
  AutoMovieEngineValidation,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { violationCount } from "../internal/test/archetypes/violationCount";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import { joint } from "../internal/test/engine/joint";
import { keyframe } from "../internal/test/engine/keyframe";
import { makeExpression } from "../internal/test/engine/makeExpression";
import { makeMotion } from "../internal/test/engine/makeMotion";
import { makePose } from "../internal/test/engine/makePose";
import {
  synthesizeLayerTestAction,
} from "../internal/test/engine/synthesizeLayerTestAction";
import { test12ValuesClose } from "../internal/test/engine/test12ValuesClose";

const ORIGIN: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const UNROTATED: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const IDENTITY: IAutoMovieTransform = AutoMovieEngineTransform.of(ORIGIN, UNROTATED);
const CONTEXT: IAutoMovieActorContext = {
  skeleton: "rig",
  position: ORIGIN,
  facingDeg: 0,
  eyeHeight: 1.6,
  speed: 1,
  restPose: { skeleton: "rig", root: null, joints: [] },
  gaits: [],
};

function hold(start: number): IAutoMovieActionCall {
  return { verb: "hold", actor: "performer", start, duration: 1 };
}

describe("reference actor synthesis", () => {
  it("binds prior rows once for a shot and resumes the last matching pose", () => {
    const ids: string[] = ["performer", "first", "second", "third"];
    const carried: IAutoMoviePose = {
      skeleton: "rig",
      root: null,
      joints: [{ bone: "spine", flexion: 17, abduction: null, twist: null }],
    };
    let priorReads: number = 0;
    const actors: IAutoMovieBeatEndActorState[] = [...ids, "performer"].map(
      (id, index) => ({
        get node(): string {
          ++priorReads;
          return id;
        },
        facing: { x: 0, y: 0, z: 1 },
        transform: IDENTITY,
        pose: index === ids.length ? carried : null,
        motion: null,
        time: 0,
        gaitPhase: null,
        rootVelocity: null,
        footPlants: null,
        mount: null,
      }),
    );
    const previous: IAutoMovieBeatEndState = {
      beat: "prior", shot: "prior", actors,
    };
    const contexts: Map<string, IAutoMovieActorContext> = new Map([
      ["performer", CONTEXT],
    ]);
    const placements: Map<string, IAutoMovieVector3> = new Map(
      ids.map((id) => [id, ORIGIN]),
    );
    const result = AutoMovieEngineShot.performShot({
      script: {
        logline: "A performer holds their pose.",
        theme: "Continuity",
        beats: [{ id: "hold", name: "Hold", summary: "Stay still.", durationHint: 3 }],
        cast: [{ node: "performer", character: "Performer", modelRef: null }],
      },
      staged: {
        mounts: [],
        scene: {
          id: "stage",
          name: "Stage",
          nodes: ids.map((id) => ({
            id,
            model: id,
            transform: IDENTITY,
            motion: null,
            pose: null,
          })),
          lights: [],
          cameras: [
            {
              id: "camera",
              transform: AutoMovieEngineTransform.of({ x: 0, y: 1, z: 3 }, UNROTATED),
              fovY: 45,
              near: 0.1,
              far: 100,
              depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 1 },
            },
          ],
        },
      },
      performance: {
        beat: "hold",
        plan: "Hold the carried pose.",
        draft: [hold(0), hold(1), hold(2)],
        revise: { review: "The held pose continues.", final: null },
        duration: 3,
      },
      synthesize: AutoMovieEnginePerformance.makeActorSynthesizer(contexts, placements),
      skeleton: () => null,
      previous,
    });
    assert.ok(result.success && result.value !== null);
    assert.equal(result.value.motions.performer?.duration, 3);
    assert.deepEqual(
      result.value.motions.performer?.keyframes.map(
        (key: IAutoMovieKeyframe): IAutoMoviePose => key.pose,
      ),
      [carried, carried, carried, carried],
    );
    // The stance pass independently checks the performer's first prior row.
    assert.equal(priorReads, actors.length + 1);
  });
});

describe("performance compilation", () => {
  it("masks each repeated source pose once and retains exact seam easing", () => {
    let boneReads: number = 0;
    const root: IAutoMovieTransform = AutoMovieEngineTransform.of(
      { x: 2, y: 0, z: 0 },
      UNROTATED,
    );
    const clip: IAutoMovieMotion = {
      id: "cycle",
      skeleton: "rig",
      duration: 1,
      loop: "repeat",
      keyframes: [0, 0.5, 1].map((time) => ({
        time,
        pose: {
          skeleton: "rig",
          root,
          joints: [
            {
              get bone(): AutoMovieHumanoidBone {
                ++boneReads;
                return "leftUpperArm";
              },
              flexion: 40 * time,
              abduction: null,
              twist: null,
            },
          ],
        },
        expression: null,
        easing: time === 0 ? "step" : "linear",
        bezier: null,
      })),
    };
    const action: IAutoMovieActionCall = {
      verb: "gesture",
      kind: "wave",
      actor: "performer",
      start: 0,
      duration: 3,
      repeat: 3,
      region: "upperBody",
    };
    const result = AutoMovieEnginePerformance.compilePerformance([action], () => clip);
    const motion: IAutoMovieMotion = result.performances.performer!;
    assert.equal(boneReads, clip.keyframes.length);
    assert.deepEqual(motion.keyframes.map((key) => key.time), [0, 0.5, 1, 1.5, 2, 2.5, 3]);
    assert.deepEqual(motion.keyframes.map((key) => key.easing), [
      "step", "linear", "step", "linear", "step", "linear", "linear",
    ]);
    assert.equal(motion.keyframes[2]?.pose.root, root);
    assert.notEqual(motion.keyframes[1]?.pose.joints, motion.keyframes[3]?.pose.joints);
    assert.equal(clip.keyframes[2]?.easing, "linear");
    const sample = AutoMovieEngineMotionSampling.prepareSampleMotion(motion);
    assert.deepEqual([1.25, 0, 2.75, 1].map((time) => sample(time).pose.joints[0]?.flexion), [
      40, 0, 30, 40,
    ]);
  });
});

/**
 * Build the original launch action with caller overrides applied last.
 *
 * Speed 20, release .5 and participant names are authored defaults, with
 * explicit per-case overrides. The owning test performs every solve and
 * assertion.
 */
function launch(
  over: Partial<IAutoMovieLaunchAction> = {},
): IAutoMovieLaunchAction {
  return {
    verb: "launch",
    actor: "archer",
    projectile: "arrow",
    at: { kind: "node", node: "foe" },
    speed: 20,
    start: 0.5,
    duration: "auto",
    ...over,
  };
}

/**
 * A change of gait period keeps the previous normalized phase.
 *
 * Scenarios:
 *
 * 1. The 0.6175 s mark in a 0.95 s walk resumes at 0.312 s in a 0.48 s sprint,
 *    still through the second half of the stride.
 * 2. A legacy context without a source period keeps its seconds.
 */
function gaitPeriod(): void {
  const context: IAutoMovieActorContext = {
    skeleton: "rig",
    gaits: [
      {
        name: "sprint",
        period: 0.48,
        limbs: [{ bone: "leftUpperLeg", phase: 0, duty: 0.25, amplitude: 25 }],
      },
    ],
    position: { x: 0, y: 0, z: 0 },
    facingDeg: 0,
    speed: 4,
    eyeHeight: 1.6,
    restPose: makePose([]),
    gaitPhase: 0.6175,
  };
  const call: IAutoMovieActionCall = {
    verb: "locomote",
    actor: "runner",
    gait: "sprint",
    start: 0,
    duration: "auto",
    to: { kind: "node", node: "unplaced" },
  };
  function resume(given: IAutoMovieActorContext): IAutoMovieMotion {
    return AutoMovieEnginePerformance.makeActorSynthesizer(
      new Map([["runner", given]]),
      new Map(),
    )(call, "runner")!;
  }
  assert.ok(nclose(
      resume({ ...context, gaitPeriod: 0.95 }).gaitCycle!.phaseAt,
      0.312,
      1e-12,
    ), "walk phase maps to the same normalized sprint phase");
  assert.ok(nclose(resume(context).gaitCycle!.phaseAt, 0.1375, 1e-12), "older synthesis contexts retain their meaning");
}

describe("AutoMovieEnginePerformance.compileLaunch", (): void => {
  /**
   * `compileLaunch`: compose the `launch` verb's primitives into a projectile
   * flight plus the target's scheduled reaction. The contract: the baked flight
   * lands on the target, the reaction is scheduled at the computed contact (not a
   * hand-timed one), and its `from` recoils the body along the shot's travel.
   *
   * Scenarios:
   *
   * 1. A direct shot at a downrange target compiles: the clip is the projectile
   *    node's flight, its last position sits on the target, and the solved launch
   *    speed matches the request. Its contact and hit events record the landing
   *    velocity, the launch velocity after the flight's fall under gravity.
   * 2. With `onHit`, the emitted `react` targets the struck node, starts at
   *    `action.start + hitTime` (the computed contact, offset by the launch's own
   *    start), and carries the force/unbalance through.
   * 3. The react's `from` sits upstream of the incoming velocity, so `target − from`
   *    points down the arrow's travel: the body is knocked the way the arrow
   *    flew, not toward the shooter.
   * 4. Without `onHit`, no reaction is scheduled (`react` is null).
   * 5. The lobbed `high` arc reaches the same target with a longer flight than the
   *    flat `direct` arc.
   * 6. A target out of range at the given speed → null (nothing to fly).
   * 7. A vertical lob to exactly its apex (under a custom gravity) arrives with zero
   *    speed: the degenerate case where the incoming direction falls back to the
   *    sightline, so the reaction still has a well-formed `from`.
   * 8. With `targetAt`, the aim **leads a moving target**: against a foe sliding
   *    downrange, the baked flight lands where the target will be (past its start
   *    point), and the react is still timed to the computed contact. `targetAt`
   *    reads shot time, so a launch loosed at 0.5 s meets the foe where it stands
   *    at `0.5 + hitTime`, not where it stood `hitTime` after the shot began.
   * 9. A nodeless aim without onHit keeps its flight/contact; requesting a recoil
   *    with a null targetNode is refused rather than silently omitted.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the baked path, reaction start, travel direction, arc variants, unreachable and zero-velocity controls and moving-target timing.
   * @evidence contracts/development/testing.md#behavioral-verification The test compiles authored test-scene launches and samples their emitted clip endpoints and reaction records. It varies arc, target movement, reaction request and the presence of a target identity.
   * @evidence contracts/development/testing.md#independent-expectations The fixture supplies source speed, target path and launch delay independently. The reaction must use authored start plus computed contact and point along the sampled incoming path. A high arc is compared against a direct arc to the same position, and a delayed moving target is evaluated at that same full shot time.
   */
  test("`compileLaunch`", (): void => {
    const origin: IAutoMovieVector3 = { x: 0, y: 1.6, z: 0 };
    const target: IAutoMovieVector3 = { x: 12, y: 1.4, z: 0 };

    const hit: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch({
      action: launch({ onHit: { force: 0.7, unbalance: true } }),
      origin,
      target,
      targetNode: "foe",
    })!;

    // 1. the flight lands on the target, at the requested speed
    assert.equal(hit.clip.id, "trajectory:arrow", "the flight is the projectile node's clip");
    const values: number[] = hit.clip.tracks[0]!.values;
    assert.ok(vclose(
        {
          x: values[values.length - 3]!,
          y: values[values.length - 2]!,
          z: values[values.length - 1]!,
        },
        target,
        2e-3,
      ), "the baked flight ends on the target");
    assert.ok(vclose(hit.hitPoint, target, 2e-3), "the hit point is the target");
    assert.ok(nclose(
        Math.hypot(hit.velocity.x, hit.velocity.y, hit.velocity.z),
        20,
        1e-9,
      ), "launch speed matches the request");
    assert.ok(hit.hitTime > 0, "a positive flight time");
    const landing: IAutoMovieVector3 = {
      x: hit.velocity.x + AutoMovieEngineGravity.DOWN.x * hit.hitTime,
      y: hit.velocity.y + AutoMovieEngineGravity.DOWN.y * hit.hitTime,
      z: hit.velocity.z + AutoMovieEngineGravity.DOWN.z * hit.hitTime,
    };
    assert.ok(hit.events[0]!.velocity !== undefined &&
        vclose(hit.events[0]!.velocity, landing, 1e-9) &&
        hit.events[1]!.velocity !== undefined &&
        vclose(hit.events[1]!.velocity, landing, 1e-9), "the contact and the hit record the landing velocity");

    // 2. the reaction is scheduled at the computed contact
    const react: IAutoMovieReactAction = hit.react!;
    assert.equal(react.actor, "foe", "the struck node reacts");
    assert.equal(react.verb, "react", "react verb");
    assert.ok(nclose(react.start, 0.5 + hit.hitTime), "react starts at launch.start + hitTime");
    assert.ok(nclose(react.force, 0.7), "force carried through");
    assert.equal(react.unbalance, true, "unbalance carried through");
    assert.deepEqual(hit.events.map(
        (event: IAutoMovieInteractionEvent): AutoMovieInteractionEventKind =>
          event.kind,
      ), ["contact", "hit", "fall"], "the launch emits contact, hit, and fall events");
    assert.ok(hit.events[0]!.actionIndex === null &&
        nclose(hit.events[0]!.time, react.start) &&
        hit.events[0]!.point !== null &&
        vclose(hit.events[0]!.point, target, 2e-3), "the contact time and point follow the solved landing");
    assert.deepEqual(namedFacts([
        [
          "hitEventsSource",
          (): boolean => hit.events[0]!.source === "collisionSolver",
        ],
        ["hitEventsTarget", (): boolean => hit.events[0]!.target === "foe"],
        ["hitEventsObject", (): boolean => hit.events[0]!.object === "arrow"],
        [
          "hitEventsActionIndex",
          (): boolean => hit.events[0]!.actionIndex === null,
        ],
        [
          "hitEventsPoint",
          (): boolean =>
            hit.events[0]!.actionIndex === null && hit.events[0]!.point !== null,
        ],
      ]), {
        hitEventsSource: true,
        hitEventsTarget: true,
        hitEventsObject: true,
        hitEventsActionIndex: true,
        hitEventsPoint: true,
      }, "the contact event is the collision-solver landing");
    assert.ok(nclose(hit.events[1]!.time, react.start), "the hit event uses the reaction contact second");
    assert.deepEqual(namedFacts([
        [
          "hitEventsSource",
          (): boolean => hit.events[1]!.source === "impactOutput",
        ],
        ["hitEventsReaction", (): boolean => hit.events[1]!.reaction === "foe"],
      ]), { hitEventsSource: true, hitEventsReaction: true }, "the hit event names the downstream reaction");
    assert.deepEqual(namedFacts([
        ["hitEventsKind", (): boolean => hit.events[2]!.kind === "fall"],
        [
          "hitEventsActor",
          (): boolean =>
            hit.events[2]!.kind === "fall" && hit.events[2]!.actor === "foe",
        ],
        [
          "hitEventsSource",
          (): boolean =>
            hit.events[2]!.kind === "fall" &&
            hit.events[2]!.source === "impactOutput",
        ],
        [
          "hitEventsReaction",
          (): boolean =>
            hit.events[2]!.kind === "fall" && hit.events[2]!.reaction === "foe",
        ],
      ]), {
        hitEventsKind: true,
        hitEventsActor: true,
        hitEventsSource: true,
        hitEventsReaction: true,
      }, "unbalance emits a fall event");

    // 3. `from` sits upstream of the incoming velocity: the body is knocked the
    // way the arrow flew, not toward the shooter. `hitPoint − from` reconstructs
    // the incoming direction within the selected tolerance, and
    // it runs downrange (+x, no lateral drift for this in-plane shot).
    const from: IAutoMovieVector3 | null =
      react.from.kind === "point" ? react.from.point : null;
    assert.ok(from !== null, "react.from is a world point");
    const knock: IAutoMovieVector3 = {
      x: hit.hitPoint.x - from!.x,
      y: hit.hitPoint.y - from!.y,
      z: hit.hitPoint.z - from!.z,
    };
    assert.ok(knock.x > 0 && Math.abs(knock.z) < 1e-9 && nclose(knock.z, 0, 1e-9), "the recoil runs downrange (+x), no lateral drift");
    const vHit: IAutoMovieVector3 = AutoMovieEngineAir.prepareProjectile({
      origin,
      velocity: hit.velocity,
      gravity: AutoMovieEngineGravity.DOWN,
    })(hit.hitTime).velocity;
    const vLen: number = Math.hypot(vHit.x, vHit.y, vHit.z);
    assert.ok(vclose(
        knock,
        { x: vHit.x / vLen, y: vHit.y / vLen, z: vHit.z / vLen },
        1e-9,
      ), "the recoil direction matches incoming velocity within 1e-9");
    assert.ok(knock.y < 0, "and it noses downward (a lobbed hit comes down)");

    // 4. no onHit → no scheduled reaction
    const quiet: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch(
      {
        action: launch(),
        origin,
        target,
        targetNode: "foe",
      },
    )!;
    assert.equal(quiet.react, null, "no onHit → no react");

    assert.deepEqual(quiet.events.map(
        (event: IAutoMovieInteractionEvent): AutoMovieInteractionEventKind =>
          event.kind,
      ), ["contact", "hit"], "a hit without onHit still records contact and hit");
    assert.equal(quiet.events[1]!.reaction, null, "but it records no downstream reaction");
    const listedActor: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch(
      {
        action: launch({ actor: ["archer", "spotter"] }),
        origin,
        target,
        targetNode: "foe",
      },
    )!;
    assert.equal(listedActor.events[0]!.actor, "archer", "actor-list launch events use the first actor");
    const emptyActor: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch(
      {
        action: launch({ actor: [] }),
        origin,
        target,
        targetNode: "foe",
      },
    )!;
    assert.equal(emptyActor.events[0]!.actor, null, "empty actor-list launch events record no initiator");

    // 4b. A literal aim without onHit still flies and records contact only.
    const pointed: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch(
      {
        action: launch({ at: { kind: "point", point: target } }),
        origin,
        target,
        targetNode: null,
      },
    )!;
    assert.equal(pointed.react, null, "a nodeless target → no react");
    assert.deepEqual(pointed.events.map(
        (event: IAutoMovieInteractionEvent): AutoMovieInteractionEventKind =>
          event.kind,
      ), ["contact"], "a point target records contact but no node hit");
    assert.equal(pointed.events[0]!.target, null, "the contact has no target node");
    assert.ok(pointed.clip.id === "trajectory:arrow" &&
        vclose(pointed.hitPoint, target, 2e-3), "but the flight still bakes");
    for (const targetNode of [null])
      assert.ok(throwsError(
          (): unknown =>
            AutoMovieEnginePerformance.compileLaunch({
              action: launch({ onHit: { force: 0.9 } }),
              origin,
              target,
              targetNode,
            }),
          ["onHit requires", "targetNode", "struck actor"],
        ), "a requested reaction without an identified struck actor is refused");

    // 5. the high arc flies longer than the direct arc to the same target
    const direct: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch(
      {
        action: launch(),
        origin,
        target,
        targetNode: "foe",
      },
    )!;
    const high: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch(
      {
        action: launch(),
        origin,
        target,
        targetNode: "foe",
        arc: "high",
      },
    )!;
    assert.ok(high.hitTime > direct.hitTime, "the high arc flies longer than the direct arc");
    assert.ok(vclose(high.hitPoint, target, 2e-3), "the high arc also lands on the target");

    // 6. out of range → null
    assert.equal(AutoMovieEnginePerformance.compileLaunch({
        action: launch({ speed: 4 }),
        origin,
        target: { x: 200, y: 1.4, z: 0 },
        targetNode: "foe",
      }), null, "a target out of range → null");

    // 7. a vertical lob to exactly its apex under a custom gravity: speed 10,
    // g = 8 → apex 100/16 = 6.25 m (all exact in float), where the projectile
    // arrives with zero velocity. The incoming direction degenerates, so `from`
    // falls back to the sightline (straight up), one meter below the target.
    const apex: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch(
      {
        action: launch({ speed: 10, onHit: { force: 0.5 } }),
        origin: { x: 0, y: 0, z: 0 },
        target: { x: 0, y: 6.25, z: 0 },
        targetNode: "foe",
        gravity: { x: 0, y: -8, z: 0 },
      },
    )!;
    assert.ok(vclose(apex.hitPoint, { x: 0, y: 6.25, z: 0 }, 1e-6), "the apex lob lands on the target");
    assert.ok(apex.react!.from.kind === "point" &&
        vclose(apex.react!.from.point, { x: 0, y: 5.25, z: 0 }, 1e-6), "the apex-lob react.from falls back to the sightline");
    assert.equal(apex.react!.unbalance, undefined, "onHit without unbalance carries undefined through");

    // 8. leading a MOVING target: with `targetAt` sampling a foe sliding downrange
    // (+x at 4 m/s from x = 10 at shot time 0), the aim leads it: the baked
    // flight lands where the target WILL be when the arrow arrives, shot time
    // `start + hitTime`, past its start point, and the react is still timed to
    // the computed contact.
    const startAt: IAutoMovieVector3 = { x: 10, y: 1.4, z: 0 };
    /**
     * The authored target starts at X=10 and moves along +X at 4 m/s.
     *
     * The authored affine path X=10+4t is independent of the ballistic solver.
     * The owner's landing check uses returned flight time, so it witnesses
     * interception consistency rather than independently measuring the root
     * time.
     */
    function slide(t: number): IAutoMovieVector3 {
      return {
        x: startAt.x + 4 * t,
        y: startAt.y,
        z: startAt.z,
      };
    }
    const led: IAutoMovieLaunchResult = AutoMovieEnginePerformance.compileLaunch({
      action: launch({ speed: 24, onHit: { force: 0.6 } }),
      origin,
      target: startAt,
      targetNode: "foe",
      targetAt: slide,
    })!;
    assert.ok(vclose(led.hitPoint, slide(0.5 + led.hitTime), 2e-3), "the led flight lands where the moving target will be");
    assert.ok(led.hitPoint.x > startAt.x + 1e-3, "leading a +x mover aims past its start point");
    assert.ok(led.react !== null && nclose(led.react.start, 0.5 + led.hitTime), "the moving-target react is timed to the computed contact");
    assert.ok(led.events.some(
        (event: IAutoMovieInteractionEvent): boolean =>
          event.kind === "hit" &&
          event.target === "foe" &&
          nclose(event.time, 0.5 + led.hitTime),
      ), "the moving-target hit event follows the led contact time");
  });
});

describe("AutoMovieEnginePerformance.makeActorSynthesizer", (): void => {
  /**
   * Actor-local synthesis resolves its gait, target and live frame before
   * compiling owned channels.
   *
   * Scenarios:
   *
   * 1. Two distinct rigs share a gaze and face instruction, with travel assigned to
   *    only one.
   * 2. Delayed gaze reads the moving observer. A rigidly moved preliminary root
   *    carries its staged heading.
   * 3. A missing actor or gait omits the clip; duplicate gait names refuse lookup.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Examines generated channels, world frame and gaze. The two actor records separate actor-only travel, world and actor-relative gaze, and missing or duplicate gait inputs.
   * @evidence contracts/development/testing.md#independent-expectations Five metres at unit speed gives five seconds, and a quarter turn transforms local Z to world X.
   * @evidence contracts/development/common.md#meaningful-documentation Specifies the timing and coordinate observations.
   */
  test("actor-local synthesis resolves its gait, target and live frame before compiling owned channels", (): void => {
    const rig: IAutoMovieActorContext = {
      skeleton: "first",
      gaits: [
        {
          name: "walk",
          period: 1,
          limbs: [{ bone: "leftUpperLeg", phase: 0, duty: 0.5, amplitude: 25 }],
        },
      ],
      position: { x: 0, y: 0, z: 0 },
      facingDeg: 0,
      speed: 1,
      eyeHeight: 1.6,
      restPose: makePose([joint("spine", { flexion: 0 })]),
    };
    const other = {
      ...rig,
      skeleton: "second",
      position: { x: 0, y: 0, z: 5 },
      facingDeg: 180,
    };
    const actors = new Map([
      ["walker", rig],
      ["reader", other],
    ]),
      nodes = new Map([
        ["reader", other.position],
        ["walker", rig.position],
      ]);
    const make = AutoMovieEnginePerformance.makeActorSynthesizer(actors, nodes);
    const to = { kind: "node", node: "reader" } as const;
    const walk: IAutoMovieActionCall = {
      verb: "locomote",
      gait: "walk",
      to,
      actor: "walker",
      start: 0,
      duration: "auto",
    };
    const look: IAutoMovieActionCall = {
      verb: "lookAt",
      to,
      actor: "walker",
      start: 0,
      duration: 5,
    };
    const face: IAutoMovieActionCall = {
      verb: "emote",
      preset: "happy",
      intensity: 0.9,
      actor: ["walker", "reader"],
      start: 0,
      duration: 5,
    };
    const records = AutoMovieEnginePerformance.compilePerformance(
      [
        walk,
        look,
        { ...look, actor: "reader", to: { kind: "node", node: "walker" } },
        face,
      ],
      make,
    ).performances;
    for (const [name, travels] of [
      ["walker", true],
      ["reader", false],
    ] as const) {
      const clip = records[name]!;
      const bones = clip.keyframes.flatMap((k) =>
        k.pose.joints.map((j) => j.bone),
      );
      assert.deepEqual(bones.includes("leftUpperLeg"), travels, "owns travel");
      assert.ok(bones.includes("head") &&
          clip.keyframes.some((k) => k.expression?.preset === "happy"), "owns gaze and face");
      assert.equal(clip.duration, 5, "authored duration");
    }
    assert.deepEqual([make(walk, "absent"), make({ ...walk, gait: "run" }, "walker")], [null, null], "absent actor and missing gait");
    assert.ok(throwsError(() =>
        AutoMovieEnginePerformance.makeActorSynthesizer(
          new Map([["walker", { ...rig, gaits: [...rig.gaits, ...rig.gaits] }]]),
          nodes,
        )(walk, "walker"),
      ), "ambiguous gait name");
    const root = {
      ...IDENTITY_TRANSFORM,
      translation: { x: 0, y: 0, z: 1 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        45,
      ),
    };
    const motion = makeMotion(
      [keyframe(0, makePose([], root)), keyframe(1, makePose([], root))],
      1,
    );
    const frame = AutoMovieEngineKinematics.prepareResolveActorWorldFrame(
      { ...rig, position: { x: 1, y: 0, z: 2 }, facingDeg: 90 },
      motion,
    )(1)!;
    assert.ok(vclose(frame.position, { x: 2, y: 0, z: 2 }, 1e-9) &&
        Math.abs(frame.facingDeg - 135) <= 1e-9, "world position and facing compose");
    assert.equal(AutoMovieEngineKinematics.prepareResolveActorWorldFrame(rig, undefined)(0), null, "no preliminary frame");
    const moving = AutoMovieEnginePerformance.makeActorSynthesizer(
      actors,
      nodes,
      undefined,
      (_actor, time) => ({
        position: { x: time, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
        facingDeg: 0,
      }),
    );
    function off(time: number) {
      return (
        AutoMovieEngineMotionSampling.prepareSampleMotion(
          moving(look, "walker")!,
        )(time).pose.joints.find((j) => j.bone === "head")!.twist ?? 0
      );
    }
    assert.ok(Math.abs(off(4) - off(0)) > 1, "changing observer changes gaze");
    gaitPeriod();
  });

  /**
   * A generated balance response depends on the signal's amplitude, direction and
   * rig.
   *
   * Scenarios:
   *
   * 1. Larger and unbalanced inputs increase flexion while staying inside the rig
   *    limits.
   * 2. Mirrored signals produce opposite head displacements. A missing rig emits no
   *    clip.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads generated clips, validation and resolved head positions. The supplied skeleton gives timing, amplitude and mirror cases, and the absent-rig case exercises the separate admission path.
   * @evidence contracts/development/testing.md#independent-expectations A reflected source must reflect displacement across the sagittal plane.
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the sampled response and directional twin.
   */
  test("a generated balance response depends on the signal's amplitude, direction and rig", (): void => {
    const rig = createSkeleton();
    const ctx: IAutoMovieActorContext = {
      skeleton: rig.id,
      rig,
      gaits: [],
      position: { x: 0, y: 0, z: 0 },
      speed: 1,
      facingDeg: 0,
      eyeHeight: 1.6,
      restPose: makePose([]),
    };
    const nodes = new Map<string, IAutoMovieVector3>([
      ["front", { x: 0, y: 0, z: 2 }],
      ["left", { x: 2, y: 0, z: 0 }],
      ["right", { x: -2, y: 0, z: 0 }],
    ]);
    const synth = AutoMovieEnginePerformance.makeActorSynthesizer(
      new Map([["actor", ctx]]),
      nodes,
    );
    function signal(
      force: number,
      node: string = "front",
      unbalance: boolean = false,
    ): IAutoMovieReactAction {
      return {
        verb: "react",
        actor: "actor",
        start: 0,
        duration: "auto",
        from: { kind: "node", node },
        force,
        unbalance,
      };
    }
    function clip(force: number, node?: string, unbalance?: boolean) {
      return synth(signal(force, node, unbalance), "actor")!;
    }
    function peak(motion: IAutoMovieMotion) {
      return Math.max(
        ...motion.keyframes.flatMap((k) =>
          k.pose.joints.map((j) => Math.abs(j.flexion ?? 0)),
        ),
      );
    }
    const soft = clip(0.3),
      strong = clip(0.9);
    assert.ok(
      strong.keyframes.length === 3 &&
        nclose(strong.duration, 0.5, 1e-12) &&
        strong.loop === "none",
      "generated timing",
    );
    assert.ok(peak(strong) > peak(soft) &&
        peak(clip(0.6, "front", true)) > peak(clip(0.6)), "larger signal and unbalance increase amplitude");
    for (const motion of [soft, strong])
      assert.equal(AutoMovieEngineMotionValidation.validateMotion({ motion, skeleton: rig })
          .success, true, "rig-valid response");
    function read(node: string) {
      return AutoMovieEngineKinematics.prepareResolvePose(rig)(
        AutoMovieEngineMotionSampling.prepareSampleMotion(clip(0.7, node))(0.16).pose,
      ).find((b) => b.bone === "head")!.worldPosition.x;
    }
    assert.ok(read("left") < -0.01 && read("right") > 0.01, "mirrored displacements");
    const rigless = AutoMovieEnginePerformance.makeActorSynthesizer(
      new Map([["actor", { ...ctx, rig: undefined }]]),
      nodes,
    );
    assert.equal(rigless(signal(0.7), "actor"), null, "missing rig");
  });
});

describe("AutoMovieEnginePerformance.compilePerformance", (): void => {
  /**
   * Each addressed actor owns a clip assembled from its nonempty synthesized
   * cycles.
   *
   * Scenarios:
   *
   * 1. A repeated cycle followed by a gap and a single cycle retains each distinct
   *    boundary.
   * 2. A null actor result is omitted. Prototype-spelled actor ids are ordinary own
   *    keys.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads clip identities, complete key times and omissions. The same short synthesized clip supplies separately placed actions, with a unison placement and an omitted branch.
   * @evidence contracts/development/testing.md#independent-expectations Two one-second cycles end at two; the last placement covers seconds three to four.
   * @evidence contracts/development/common.md#meaningful-documentation Describes time and key ownership.
   */
  test("each addressed actor owns a clip assembled from its nonempty synthesized cycles", (): void => {
    const part = makeMotion(
      [keyframe(0, makePose([])), keyframe(1, makePose([]))],
      1,
    );
    const synth: IAutoMovieActionSynthesizer = (_, actor) =>
      actor === "silent" ? null : part;
    function wave(
      actor: string | string[],
      start: number,
      repeat?: number,
    ): IAutoMovieActionCall {
      return {
        verb: "gesture",
        kind: "wave",
        actor,
        start,
        duration: 1,
        repeat,
      };
    }
    const reserved = ["__proto__", "constructor", "toString"];
    const actors = AutoMovieEnginePerformance.compilePerformance(
      [wave([...reserved, "silent"], 0, 2), wave("__proto__", 3)],
      synth,
    ).performances;
    assert.deepEqual(Object.keys(actors), reserved, "exact exported actors");
    assert.deepEqual(Object.getPrototypeOf(actors), Object.prototype, "ordinary table prototype");
    for (const actor of reserved) {
      assert.ok(Object.hasOwn(actors, actor) && actors[actor]!.id === `perform:${actor}`, "actor owns named performance");
      const clip = actors[actor]!;
      const expected = actor === "__proto__" ? [0, 1, 2, 3, 4] : [0, 1, 2];
      assert.deepEqual(clip.keyframes.map((key) => key.time), expected, "ordered cycle and placement boundaries");
      assert.deepEqual(clip.duration, expected.at(-1), "duration at final key");
    }
    assert.deepEqual(Object.keys(
        AutoMovieEnginePerformance.compilePerformance([], synth).performances,
      ), [], "empty action set");
  });

  /**
   * Assigned regions determine which authored channels survive and which are
   * reported as lost.
   *
   * Scenarios:
   *
   * 1. Upper-body and face layers author different expressions; the face layer owns
   *    the composite expression.
   * 2. A lower-body clip drops an arm and expression, while a root on an upper-body
   *    clip is separately reported.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Checks the returned masked records and the remaining pose and expression. The unit compiles short in-memory clips with each channel alone and with overlapping pose, expression and root channels.
   * @evidence contracts/development/testing.md#independent-expectations Face, arm, leg and root have explicitly different owners.
   * @evidence contracts/development/common.md#meaningful-documentation States both sides of the mask.
   */
  test("assigned regions determine which authored channels survive and which are reported as lost", (): void => {
    function action(
      region: IAutoMovieActionCall["region"],
    ): IAutoMovieActionCall {
      return {
        verb: "gesture",
        kind: "wave",
        actor: "actor",
        region,
        start: 0,
        duration: 1,
      };
    }
    const synth: IAutoMovieActionSynthesizer = (call): IAutoMovieMotion => {
      const pose = makePose(
        [
          joint("leftUpperLeg", { flexion: 10 }),
          joint("leftUpperArm", { flexion: 20 }),
        ],
        IDENTITY_TRANSFORM,
      );
      const face = makeExpression(call.region === "face" ? "happy" : "angry", 1);
      return makeMotion(
        [keyframe(0, pose, "linear", face), keyframe(1, pose, "linear", face)],
        1,
      );
    };
    const lower = AutoMovieEnginePerformance.compilePerformance(
      [action("lowerBody")],
      synth,
    );
    assert.deepEqual(lower.masked, [
      {
        action: 0,
        actor: "actor",
        region: "lowerBody",
        bones: ["leftUpperArm"],
        root: false,
        expression: true,
      },
    ], "lower body loss");
    assert.ok(lower.performances.actor!.keyframes.every(
        (k) =>
          k.expression === null &&
          k.pose.joints.some((j) => j.bone === "leftUpperLeg") &&
          !k.pose.joints.some((j) => j.bone === "leftUpperArm"),
      ), "retained leg and stripped expression");
    const result = AutoMovieEnginePerformance.compilePerformance(
      [action("upperBody"), action("face")],
      synth,
    );
    assert.ok(result.performances.actor!.keyframes.every(
        (k) => k.expression?.preset === "happy",
      ), "face owns the active expression");
    assert.ok(result.masked.some(
        (m) => m.action === 0 && m.actor === "actor" && m.root && m.expression,
      ), "upper-body root and face lost");
  });

  /**
   * A content layer owns its joints and expression only during its active window. Root travel persists.
   *
   * Scenarios:
   * 1. A gap after walking holds its destination, with neither the departing leg nor incoming head.
   * 2. A later face and head enter together, leaving the lead-in empty when no earlier body clip exists.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Samples both the interior of an interval and the authored boundary. The three short synthetic clips give separate observation points for root carry and for release of limb and facial channels.
   * @evidence contracts/development/testing.md#independent-expectations The actions occupy seconds zero to one and three to four.
   * @evidence contracts/development/common.md#meaningful-documentation Identifies held and released channels.
   */
  test("a content layer owns its joints and expression only during its active window", (): void => {
    const actor = "hero",
      to = { kind: "node", node: "x" } as const;
    const walk: IAutoMovieActionCall = {
      verb: "locomote",
      actor,
      start: 0,
      duration: "auto",
      region: "lowerBody",
      gait: "walk",
      to,
    };
    const look: IAutoMovieActionCall = {
      verb: "lookAt",
      actor,
      to,
      start: 3,
      duration: 1,
    };
    const face: IAutoMovieActionCall = {
      verb: "emote",
      actor,
      start: 3,
      duration: 1,
      preset: "happy",
      intensity: 1,
    };
    const layered = AutoMovieEnginePerformance.compilePerformance(
      [walk, look, face],
      synthesizeLayerTestAction,
    ).performances[actor]!;
    const layerAt = AutoMovieEngineMotionSampling.prepareSampleMotion(layered);
    const gap = layerAt(2);
    assert.deepEqual([gap.pose.joints.map((j) => j.bone), gap.expression], [[], null], "no body or face inside gap");
    assert.ok(gap.pose.root !== null, "destination root is held");
    const active = layerAt(3.5);
    assert.ok(active.pose.joints.some((j) => j.bone === "head") &&
        active.expression !== null, "late head and face own the active interval");
    const padded = AutoMovieEnginePerformance.compilePerformance(
      [look, face],
      synthesizeLayerTestAction,
    )
      .performances[actor]!;
    const prior = AutoMovieEngineMotionSampling.prepareSampleMotion(padded)(1.5);
    assert.deepEqual([prior.pose.joints, prior.pose.root, prior.expression], [[], null, null], "unclaimed padding");
    assert.deepEqual([padded.keyframes[0]!.time, padded.duration], [0, 4], "full endpoint clock");
  });
});

describe("AutoMovieEnginePerformance.makeActorSynthesizer", (): void => {
  /** The context needs gaits; no locomotion is exercised here. */
  const WALK: IAutoMovieGait = {
    name: "walk",
    period: 1,
    limbs: [{ bone: "leftUpperLeg", phase: 0, duty: 0.5, amplitude: 25 }],
  };

  function range(min: number, max: number): IAutoMovieAngleRange {
    return {
      min,
      max,
    };
  }

  /** A cervical constraint: `lookAt` drives flexion and twist, never abduction. */
  function cervical(
    flexion: IAutoMovieAngleRange | null,
    twist: IAutoMovieAngleRange | null,
  ): IAutoMovieJointConstraint {
    return { flexion, abduction: null, twist };
  }

  /** The gaze chain the S-06 run declared, the one the reproduction ran on. */
  const S06: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointConstraint>> = {
    neck: cervical(range(-50, 60), range(-70, 70)),
    head: cervical(range(-30, 30), range(-30, 30)),
  };

  function rigWith(
    constraints: Partial<
      Record<AutoMovieHumanoidBone, IAutoMovieJointConstraint>
    >,
    drop: AutoMovieHumanoidBone | null = null,
  ): IAutoMovieSkeleton {
    const base: IAutoMovieSkeleton = createSkeleton();
    return {
      ...base,
      bones: base.bones
        .filter((bone: IAutoMovieBone): boolean => bone.bone !== drop)
        .map(
          (bone: IAutoMovieBone): IAutoMovieBone => ({
            ...bone,
            constraint: constraints[bone.bone] ?? bone.constraint,
          }),
        ),
    };
  }

  /** Eyes at 1.6 m, the height every geometry below is measured from. */
  const EYE_HEIGHT: number = 1.6;

  function contextOf(rig: IAutoMovieSkeleton | null): IAutoMovieActorContext {
    return {
      skeleton: "skeleton-1",
      gaits: [WALK],
      position: { x: 0, y: 0, z: 0 },
      speed: 1,
      facingDeg: 0,
      eyeHeight: EYE_HEIGHT,
      restPose: makePose([joint("spine", { flexion: 0 })]),
      ...(rig === null ? {} : { rig }),
    };
  }

  const NODES: Map<string, IAutoMovieVector3> = new Map<
    string,
    IAutoMovieVector3
  >([["hero", { x: 0, y: 0, z: 0 }]]);

  /** The pose one `lookAt` at an explicit point synthesises for this rig. */
  function aim(
    rig: IAutoMovieSkeleton | null,
    point: IAutoMovieVector3,
  ): IAutoMoviePose {
    const action: IAutoMovieActionCall = {
      verb: "lookAt",
      to: { kind: "point", point },
      actor: "hero",
      start: 0,
      duration: 1,
    };
    const contexts: Map<string, IAutoMovieActorContext> = new Map<
      string,
      IAutoMovieActorContext
    >([["hero", contextOf(rig)]]);
    return AutoMovieEnginePerformance.makeActorSynthesizer(contexts, NODES)(
      action,
      "hero",
    )!.keyframes[0]!.pose;
  }

  function boneOf(
    pose: IAutoMoviePose,
    bone: AutoMovieHumanoidBone,
  ): IAutoMovieJointPose | undefined {
    return pose.joints.find(
      (entry: IAutoMovieJointPose): boolean => entry.bone === bone,
    );
  }

  /**
   * Allocates the requested eye angle to the head, then its actual parent neck.
   * Scenarios:
   *
   * - Positive and negative flexion, head-only flexion, lateral gaze and a locked
   *   head axis.
   * - An exhausted neck leaves an observable violation; absent and disconnected
   *   necks cannot carry the residual.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads each joint and the independent public pose validator. The same skeleton topology supplies both signed ranges, saturation with excess gaze and a missing cervical parent. The test reads the compiled clinical axes and the public pose validator.
   * @evidence contracts/development/testing.md#independent-expectations Arc tangent yields the requested angle; subtracting the available head range gives the neck share.
   * @evidence contracts/development/common.md#meaningful-documentation Identifies angular and anatomy boundaries.
   */
  test("allocates the requested eye angle to the head, then its actual parent neck", (): void => {
    const rig = rigWith(S06),
      desk = { x: 0, y: EYE_HEIGHT - 1.1, z: 1 };
    for (const dy of [-1.1, -0.3, 1.4]) {
      const demanded = (-Math.atan2(dy, 1) * 180) / Math.PI;
      const head = Math.max(-30, Math.min(30, demanded));
      const pose = aim(rig, { x: 0, y: EYE_HEIGHT + dy, z: 1 });
      const h = boneOf(pose, "head")!,
        n = boneOf(pose, "neck");
      assert.ok(nclose(h.flexion!, head) && h.abduction === null && nclose(h.twist!, 0), "head consumes available flexion");
      if (head === demanded)
        assert.deepEqual(pose.joints.map((j) => j.bone), ["head"], "no cervical residual");
      else
        assert.ok(nclose(n!.flexion!, demanded - head) && n!.twist === null, "neck holds exact excess on one axis");
      assert.equal(violationCount(AutoMovieEngineValidation.validatePoseResult(pose, rig)), 0, "admitted distribution");
    }
    const locked = rigWith({ ...S06, head: cervical(range(-30, 30), null) });
    for (const [skeleton, x, z, head, neck] of [
      [rig, 1, 0, 30, 60],
      [locked, Math.sqrt(3), 1, 0, 60],
    ] as const) {
      const pose = aim(skeleton, { x, y: EYE_HEIGHT, z });
      const h = boneOf(pose, "head")!,
        n = boneOf(pose, "neck")!;
      assert.ok(nclose(h.twist!, head) &&
          nclose(n.twist!, neck) &&
          nclose(h.flexion!, 0) &&
          n.flexion === null, "twist follows available head rotation");
      assert.equal(violationCount(
          AutoMovieEngineValidation.validatePoseResult(pose, skeleton),
        ), 0, "twist inside each joint limit");
    }
    const restricted = rigWith({
      ...S06,
      neck: cervical(range(-10, 10), range(-70, 70)),
    });
    const pose = aim(restricted, desk),
      angle = (Math.atan2(1.1, 1) * 180) / Math.PI;
    assert.ok(nclose(boneOf(pose, "neck")!.flexion!, 10) &&
        nclose(boneOf(pose, "head")!.flexion!, angle - 10), "requested direction survives exhaustion");
    assert.equal(violationCount(
        AutoMovieEngineValidation.validatePoseResult(pose, restricted),
      ), 1, "unattainable direction reports one violation");
    const detached: IAutoMovieSkeleton = {
      ...rig,
      bones: rig.bones.map((b) =>
        b.bone === "head" ? { ...b, parent: "chest" } : b,
      ),
    };
    for (const skeleton of [
      null,
      rigWith({ head: S06.head! }, "neck"),
      detached,
    ]) {
      const solo = aim(skeleton, desk);
      assert.deepEqual(solo.joints.map((j) => j.bone), ["head"], "gaze has a single anatomical owner");
      const h = solo.joints[0]!;
      assert.ok(nclose(h.flexion!, angle) && nclose(h.twist!, 0) && h.abduction === null, "head carries complete raw direction");
    }
  });
});

describe("AutoMovieEnginePerformance.makeActorSynthesizer", (): void => {
  const WALK: IAutoMovieGait = {
    name: "walk",
    period: 1,
    limbs: [{ bone: "leftUpperLeg", phase: 0, duty: 0.5, amplitude: 25 }],
  };

  function actorAt(
    position: IAutoMovieVector3,
    eyeHeight: number,
  ): IAutoMovieActorContext {
    return {
      skeleton: "h",
      gaits: [WALK],
      position,
      speed: 1,
      facingDeg: 0,
      eyeHeight,
      restPose: makePose([joint("spine", { flexion: 0 })]),
    };
  }

  /** The looker stands at the origin facing +Z, eyes at 1.6 m. */
  const HERO: IAutoMovieActorContext = actorAt({ x: 0, y: 0, z: 0 }, 1.6);

  /** Conversational range, the distance the staging schema names for a duel. */
  const GUARD_PLACEMENT: IAutoMovieVector3 = { x: 0, y: 0, z: 0.7 };

  /** A shorter performer, so the lift cannot be a constant in disguise. */
  const CHILD_PLACEMENT: IAutoMovieVector3 = { x: 0, y: 0, z: 2 };

  /** A staged thing with no actor context: its origin is wherever staging put it. */
  const ALTAR_PLACEMENT: IAutoMovieVector3 = { x: 0, y: 0.9, z: 3 };

  /** A staged camera: its translation already IS its optical point. */
  const LENS_PLACEMENT: IAutoMovieVector3 = { x: 1, y: 1.6, z: 3 };

  const contexts: Map<string, IAutoMovieActorContext> = new Map<
    string,
    IAutoMovieActorContext
  >([
    ["hero", HERO],
    ["guard", actorAt(GUARD_PLACEMENT, 1.6)],
    ["child", actorAt(CHILD_PLACEMENT, 1.2)],
    ["statue", actorAt({ x: 0, y: 0, z: 4 }, 0)],
  ]);

  const nodes: Map<string, IAutoMovieVector3> = new Map<
    string,
    IAutoMovieVector3
  >([
    ["hero", { x: 0, y: 0, z: 0 }],
    ["guard", GUARD_PLACEMENT],
    ["child", CHILD_PLACEMENT],
    ["statue", { x: 0, y: 0, z: 4 }],
    ["altar", ALTAR_PLACEMENT],
    ["lens", LENS_PLACEMENT],
  ]);

  const synth: IAutoMovieActionSynthesizer =
    AutoMovieEnginePerformance.makeActorSynthesizer(contexts, nodes);

  function lookAt(to: IAutoMovieActionTarget): IAutoMovieActionCall {
    return {
      verb: "lookAt",
      to,
      actor: "hero",
      start: 0,
      duration: 1,
    };
  }

  function look(to: IAutoMovieActionTarget): IAutoMovieMotion | null {
    return synth(lookAt(to), "hero");
  }

  /**
   * Resolves an actor's eye point before the head angle is synthesized.
   * Scenarios:
   *
   * - Equal and unequal eye heights, their centroid, and an explicit point at
   *   ground level.
   * - Zero-height actors, cameras and props have literal placement targets. A
   *   direction or missing node has no position.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Samples the synthesized head and checks exact clip equivalence where lifting is identity. The same guard is addressed once by its staged node and once by an explicit ground location in metres.
   * @evidence contracts/development/testing.md#independent-expectations Elevation is the negative arc tangent of height difference over horizontal separation.
   * @evidence contracts/development/common.md#meaningful-documentation Separates point resolution from joint-range allocation.
   */
  test("resolves an actor's eye point before the head angle is synthesized", (): void => {
    function elevation(target: IAutoMovieActionTarget, dy: number, z: number) {
      const head = look(target)!.keyframes[0]!.pose.joints.find(
        (j) => j.bone === "head",
      )!;
      assert.ok(nclose(head.flexion!, (-Math.atan2(dy, z) * 180) / Math.PI) &&
          nclose(head.twist!, 0), "eye target elevation and heading");
    }
    elevation({ kind: "node", node: "guard" }, 0, 0.7);
    elevation({ kind: "node", node: "child" }, 1.2 - 1.6, 2);
    elevation(
      { kind: "group", nodes: ["guard", "child"] },
      (1.2 - 1.6) / 2,
      (2 + 0.7) / 2,
    );
    elevation({ kind: "point", point: GUARD_PLACEMENT }, -1.6, 0.7);
    for (const [id, point] of [
      ["altar", ALTAR_PLACEMENT],
      ["lens", LENS_PLACEMENT],
      ["statue", { x: 0, y: 0, z: 4 }],
    ] as const)
      assert.ok(test12ValuesClose(
          look({ kind: "node", node: id }),
          look({ kind: "point", point }),
        ), id + " is a literal target");
    assert.deepEqual([
        look({ kind: "direction", headingDeg: 90 }),
        look({ kind: "node", node: "ghost" }),
      ], [null, null], "direction and unplaced id have no positional gaze");
  });
});

describe("AutoMovieEnginePerformance.compilePerformance", (): void => {
  /** Real engine gesture content; a simple face clip for emote; null otherwise. */
  const synth: IAutoMovieActionSynthesizer = (
    action: IAutoMovieActionCall,
  ): IAutoMovieMotion | null => {
    if (action.verb === "gesture")
      return AutoMovieEngineMotionClip.gestureMotion(
        `hero:${action.kind}`,
        "skeleton-1",
        action.kind,
        1,
      );
    if (action.verb === "emote")
      return makeMotion(
        [
          keyframe(0, makePose([]), "linear", {
            preset: "happy",
            intensity: 1,
            blendshapes: null,
          }),
          keyframe(1, makePose([]), "linear", {
            preset: "happy",
            intensity: 1,
            blendshapes: null,
          }),
        ],
        1,
      );
    return null;
  };

  function gesture(
    kind: AutoMovieGestureKind,
    region?: IAutoMovieActionCall["region"],
  ): IAutoMovieActionCall {
    return {
      verb: "gesture",
      kind,
      actor: "hero",
      start: 0,
      duration: 1,
      ...(region === undefined ? {} : { region }),
    };
  }

  /**
   * The composite projects only the requested bones and keeps authored root
   * motion. Scenarios:
   *
   * - A nod and wave retain their separate tracks at the nod stop.
   * - A crouch retains both knees and the spine; the upper-body projection only
   *   retains the spine.
   * - A facial overlay preserves the jump's vertical root at its apex.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Samples real compiled gesture keyframes. The same crouch uses full and restricted regions. Synthetic face keys exercise overlapping limb and root motion on the same actor.
   * @evidence contracts/development/testing.md#independent-expectations Authored stops give the joint angles and the jump height in metres.
   * @evidence contracts/development/common.md#meaningful-documentation Names the mask and the surviving channels.
   */
  test("the composite projects only the requested bones and keeps authored root motion", (): void => {
    function at(actions: IAutoMovieActionCall[], t: number) {
      return AutoMovieEnginePerformance.compilePerformance(
        actions,
        synth,
      ).performances.hero!.keyframes.find((frame) => nclose(frame.time, t))!.pose;
    }
    for (const region of [undefined, "upperBody"] as const) {
      const pose = at([gesture("crouch", region)], 0.3);
      assert.ok(nclose(pose.joints.find((j) => j.bone === "spine")!.flexion!, 15), "spine survives projection");
      for (const side of ["leftLowerLeg", "rightLowerLeg"] as const) {
        const row = pose.joints.find((j) => j.bone === side);
        if (region === undefined)
          assert.ok(nclose(row!.flexion!, 65), "both knees follow the authored stop");
        else assert.equal(row, undefined, "upper body excludes knees");
      }
    }
    const layered = at([gesture("nod"), gesture("wave")], 0.25);
    assert.ok(nclose(layered.joints.find((j) => j.bone === "head")!.flexion!, 22) &&
        layered.joints.some((j) => j.bone === "rightUpperArm"), "nod angle retained with active arm");
    const emote: IAutoMovieActionCall = {
      verb: "emote",
      actor: "hero",
      start: 0,
      duration: 1,
      preset: "happy",
      intensity: 1,
    };
    assert.ok(nclose(at([gesture("jump"), emote], 0.58).root!.translation.y, 0.34), "jump root survives face overlay");
  });
});

describe("AutoMovieEnginePerformance.compilePerformance", (): void => {
  /** One second per cycle, so the natural sizing is countable by hand. */
  const WALK: IAutoMovieGait = {
    name: "walk",
    period: 1,
    limbs: [
      { bone: "leftUpperLeg", phase: 0, duty: 0.5, amplitude: 25 },
      { bone: "rightUpperLeg", phase: 0.5, duty: 0.5, amplitude: 25 },
    ],
  };

  /** 1 m/s over a 1 s cycle: the walk covers exactly one metre per stride. */
  const HERO: IAutoMovieActorContext = {
    skeleton: "skeleton-1",
    gaits: [WALK],
    position: { x: 0, y: 0, z: 0 },
    speed: 1,
    facingDeg: 0,
    eyeHeight: 1.6,
    restPose: makePose([joint("spine", { flexion: 0 })]),
  };

  /** Three metres straight ahead: three whole cycles, 3.0 s of natural walk. */
  const EXIT: IAutoMovieVector3 = { x: 0, y: 0, z: 3 };

  const NODES: Map<string, IAutoMovieVector3> = new Map<
    string,
    IAutoMovieVector3
  >([
    ["hero", { x: 0, y: 0, z: 0 }],
    ["exit", EXIT],
  ]);

  const synth: ReturnType<typeof AutoMovieEnginePerformance.makeActorSynthesizer> =
    AutoMovieEnginePerformance.makeActorSynthesizer(
      new Map<string, IAutoMovieActorContext>([["hero", HERO]]),
      NODES,
    );

  /** Where the travelling root ends up, in the actor's model space. */
  function arrival(motion: IAutoMovieMotion): number {
    const last: IAutoMovieKeyframe =
      motion.keyframes[motion.keyframes.length - 1]!;
    return last.pose.root!.translation.z;
  }

  /**
   * Observe explicit locomotion duration controlling synthesized and compiled
   * seconds without changing the authored destination. The unit inspects root
   * endpoints and gait-cycle periods; no rendered cadence or previous-beat
   * resumption runs here.
   *
   * The existing regression declares 7.5 seconds for a naturally three-second
   * walk and places it at 2.5 seconds. Its expected final performance end is 10
   * rather than a natural-span substitution of 5.5; whole-shot overlap/anchor
   * gates are outside this unit.
   *
   * The local one-second gait at 1 m/s and three-metre destination independently
   * give three natural cycles. Explicit time scaling changes the observed cycle
   * period; the natural-duration full-motion twin is a metamorphic preservation
   * check, not an independent synthesis oracle.
   *
   * Scenarios:
   *
   * 1. The reproduction: `start: 2.5`, `duration: 7.5`, a target 3.0 s away at the
   *    gait's speed. The clip spans 7.5 s and the compiled performance ends at
   *    10.0 s, where it used to end at 5.5 s (2.5 + the substituted 3.0).
   * 2. The fit changes the cadence, NOT the path: the declared walk arrives at the
   *    same three metres the auto walk arrives at, and its `gaitCycle.period`
   *    scales with the clip (1 s → 2.5 s) so the recorded stride phase a later
   *    beat resumes from stays honest.
   * 3. `"auto"` keeps its meaning exactly: the same action sized by the engine still
   *    compiles the natural 3.0 s of three whole cycles.
   * 4. A quicker span works the same way in the other direction (1.5 s, half the
   *    natural), so the fit is not a one-sided "extend".
   * 5. The boundary: a declared duration equal to the natural one is a no-op, which
   *    is what makes the fit a scale rather than a rewrite.
   * 6. The step-in-place arms take the span too: a relative target (no resolvable
   *    point) and a destination the actor already stands on both honour an
   *    explicit duration, and both keep the single natural cycle under `"auto"`.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Synthesizes long/auto/quick/natural-duration walks, compiles the offset long walk and observes final span, destination Z and cycle periods; relative and already-there targets must also honor explicit versus auto duration.
   * @evidence contracts/development/testing.md#independent-expectations Three metres at 1 m/s gives natural duration 3, scaling to 7.5 gives period 2.5 and scaling to 1.5 gives period 0.5. Literal destinations, 2.5+7.5=10 and in-place periods independently bound outputs. Existing test12ValuesClose keeps exact plain-field/finite numeric equivalence for the natural-duration twin with eps0 and no prototype/NaN/signed-zero claim.
   * @evidence contracts/development/common.md#meaningful-documentation Lists the 6 numbered scenarios it runs, each sentence naming the input and the behavior it pins (first: The reproduction: `start: 2.5`, `duration: 7.5`, a target 3.0 s away at the).
   */
  test("observe explicit locomotion duration controlling synthesized and compiled seconds without changing the authored destination", (): void => {
    function walk(
      duration: IAutoMovieActionCall["duration"],
      start = 0,
    ): IAutoMovieActionCall {
      return {
        verb: "locomote",
        actor: "hero",
        gait: "walk",
        to: { kind: "node", node: "exit" },
        duration,
        start,
      };
    }
    const natural = synth(walk("auto"), "hero")!;
    assert.ok(natural.duration === 3 &&
        nclose(arrival(natural), 3) &&
        natural.gaitCycle!.period === 1, "three one-metre strides");
    for (const seconds of [1.5, 3, 7.5]) {
      const result = synth(walk(seconds), "hero")!;
      assert.ok(nclose(result.duration, seconds) &&
          nclose(result.gaitCycle!.period, seconds / 3) &&
          nclose(arrival(result), 3), "time scaling preserves stride count and endpoint");
      if (seconds === 3)
        assert.ok(test12ValuesClose(result, natural), "natural span preserves all samples");
    }
    assert.ok(nclose(
        AutoMovieEnginePerformance.compilePerformance([walk(7.5, 2.5)], synth)
          .performances.hero!.duration,
        10,
      ), "compiled action ends at its placement plus span");
    for (const target of [
      { kind: "direction", headingDeg: 90 },
      { kind: "point", point: HERO.position },
    ] as const) {
      const action: IAutoMovieActionCall = {
        verb: "locomote",
        actor: "hero",
        gait: "walk",
        to: target,
        start: 0,
        duration: 4,
      };
      assert.ok(nclose(synth(action, "hero")!.duration, 4) &&
          nclose(synth({ ...action, duration: "auto" }, "hero")!.duration, 1), "relative or coincident destination steps in place for the declared span");
    }
  });
});
