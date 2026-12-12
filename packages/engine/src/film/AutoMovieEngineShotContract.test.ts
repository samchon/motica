import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieActorContext,
  IAutoMovieBeatEndActorState,
  IAutoMovieBeatEndState,
  IAutoMovieDefinedShotContract,
  IAutoMovieEngineShotRuntime,
  IAutoMovieGait,
  IAutoMovieKeyframe,
  IAutoMovieMotion,
  IAutoMovieSceneNode,
  IAutoMovieShotPredicate,
  IAutoMovieShotProgram,
  IAutoMovieSkeleton,
  IAutoMovieStage,
  IAutoMovieStageActor,
  IAutoMovieStageSupportWindow,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEnginePerformance,
  AutoMovieEngineShot,
  AutoMovieEngineShotContract,
  AutoMovieEngineStage,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import {
  createFilmFacadeTransform as transform,
} from "../internal/test/engine/createFilmFacadeTransform";
import { levelSupportFloor } from "../internal/test/engine/levelSupportFloor";
import { makeBlockingWrite } from "../internal/test/engine/makeBlockingWrite";
import {
  makePerformanceWrite,
} from "../internal/test/engine/makePerformanceWrite";
import { makePose } from "../internal/test/engine/makePose";
import { makeScriptWrite } from "../internal/test/engine/makeScriptWrite";
import { makeStagingWrite } from "../internal/test/engine/makeStagingWrite";
import {
  shotContractFixture,
} from "../internal/test/engine/shotContractFixture";

/** Input scope fixtures use two world heights and a split lower floor. */
function stageOf(
  support: readonly IAutoMovieStageSupportWindow[],
  start: number,
  availableStart: number = 0.52,
): IAutoMovieStage {
  return makeStagingWrite({
    actors: [
      {
        node: "knightA",
        facingDeg: 0,
        position: { x: start, y: 0, z: 0 },
        support,
      },
      {
        node: "knightB",
        facingDeg: 0,
        position: { x: start, y: 3, z: 0 },
        support: [{ from: 0, surfaces: ["upper"] }],
      },
    ],
    space: {
      id: "hall",
      surfaces: [
        levelSupportFloor("path", -1, 0.13, 0),
        { ...levelSupportFloor("threshold", 0.13, 0.16, 0), availableStart },
        levelSupportFloor("room", 0.16, 1, 0),
        levelSupportFloor("upper", -1, 1, 3),
        levelSupportFloor("blocked", 2, 4, 4),
      ],
      walkable: ["path", "threshold", "room", "upper"],
    },
  });
}

const LOWER_CROSSING: readonly IAutoMovieStageSupportWindow[] = [
  { from: 0, surfaces: ["path"] },
  { from: 0.52, surfaces: ["threshold", "room"] },
  { from: 0.7, surfaces: ["room"] },
];

/** Compile the actual staged walk and frame actions against a bent-leg fixture. */
function compileSupport(
  stage: IAutoMovieStage,
  targetX: number,
  {
    plants,
    previous,
    seconds = 1,
    synthesisSpeed = 0.25,
  }: {
    plants?: IAutoMovieEngineShotRuntime["plants"];
    previous?: IAutoMovieBeatEndState;
    seconds?: number;
    synthesisSpeed?: number;
  } = {},
): ReturnType<typeof AutoMovieEngineShotContract.compileDefinedShot> {
  const rig: IAutoMovieSkeleton = createSkeleton();
  rig.bones.find(
    (bone: IAutoMovieSkeleton["bones"][number]): boolean =>
      bone.bone === "leftLowerLeg",
  )!.rest.translation.z = 0.4;
  rig.bones.push({
    bone: "leftFoot",
    parent: "leftLowerLeg",
    rest: {
      translation: { x: 0, y: -0.52, z: -0.4 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    constraint: null,
  });
  const walk: IAutoMovieGait = { name: "walk", period: 1, limbs: [] };
  const contexts: Map<string, IAutoMovieActorContext> = new Map(
    stage.actors.map(
      (actor: IAutoMovieStageActor): [string, IAutoMovieActorContext] => [
        actor.node,
        {
          skeleton: rig.id,
          rig,
          gaits: [walk],
          position: actor.position,
          facingDeg: actor.facingDeg,
          speed: synthesisSpeed,
          eyeHeight: 1.6,
          restPose: makePose([]),
        },
      ],
    ),
  );
  const positions: Map<string, IAutoMovieVector3> = new Map(
    stage.actors.map(
      (actor: IAutoMovieStageActor): [string, IAutoMovieVector3] => [
        actor.node,
        actor.position,
      ],
    ),
  );
  const shotContract: IAutoMovieDefinedShotContract = {
    beat: "beat-1",
    durationSeconds: seconds,
    participants: [
      { kind: "actor", id: "knightA" },
      { kind: "actor", id: "knightB" },
    ],
    opening: [],
    closing: [],
    events: [],
    camera: {
      intent: "Read the lower path.",
      requiredSubjects: ["knightA"],
      maxOcclusionRatio: 0.2,
    },
    reviewFrames: [{ id: "middle", time: seconds / 2, passes: ["beauty"] }],
  };
  return AutoMovieEngineShotContract.compileDefinedShot({
    shot: AutoMovieEngineShot.defineShot("level-support", {
      scene: stage.scene.id,
      contract: shotContract,
      build: (): IAutoMovieShotProgram => ({
        script: makeScriptWrite(),
        stage,
        actors: stage.actors.map(
          (
            actor: IAutoMovieStageActor,
          ): IAutoMovieShotProgram["actors"][number] => ({
            node: actor.node,
            model: actor.node,
            speed: 0.25,
            eyeHeight: 1.6,
          }),
        ),
        blocking: makeBlockingWrite({
          duration: seconds,
          actors: stage.actors.map(
            (
              actor: IAutoMovieStageActor,
            ): IAutoMovieShotProgram["blocking"]["actors"][number] => ({
              node: actor.node,
              beats: "Cross the floor.",
            }),
          ),
          camera: {
            framing: "full",
            move: "static",
            on: { kind: "node", node: "knightA" },
          },
        }),
        performance: makePerformanceWrite({
          duration: seconds,
          draft: [
            ...stage.actors.map(
              (
                actor: IAutoMovieStageActor,
              ): IAutoMovieShotProgram["performance"]["draft"][number] => ({
                verb: "locomote",
                actor: actor.node,
                start: 0,
                duration: seconds,
                gait: "walk",
                to: {
                  kind: "point",
                  point: {
                    x: targetX,
                    y: actor.position.y,
                    z: actor.position.z,
                  },
                },
              }),
            ),
            {
              verb: "frame",
              actor: "cam-main",
              start: 0,
              duration: "auto",
              framing: "full",
              move: "static",
              on: { kind: "node", node: "knightA" },
            },
          ],
        }),
        eventSamples: [],
      }),
    }),
    context: undefined,
    runtime: {
      synthesize: AutoMovieEnginePerformance.makeActorSynthesizer(contexts, positions),
      skeleton: (): IAutoMovieSkeleton => rig,
      frameFormat: { width: 1920, height: 1080 },
      plants,
      previous,
    },
  });
}

describe("AutoMovieEngineShotContract.realizeShotContract", (): void => {
  /**
   * Shot grading binds motion once and keeps the first compile result for each id.
   *
   * Scenarios:
   * 1. A performance offset holds the actor's first root and angle, then reads the
   *    motion midpoint at shot end. A later motion with the same id is ignored.
   * 2. An absent motion and an empty first motion fail only their own predicates.
   *    An explicit held performance overrides the staged motion on its node.
   * 3. Grading reads each unrelated motion id once, including with an absent id
   *    that requires searching the whole registry.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios specify source order, performance overrides, the offset clock, and the distinction between missing and present but unsampleable motion.
   * @evidence contracts/development/testing.md#behavioral-verification Grades real compiled nodes and clips with the public shot contract and observes measured roots, measured joint angles, refusals, and immutable registry ids read by preparation.
   * @evidence contracts/development/testing.md#independent-expectations A half-second offset leaves the closing read halfway between roots 0 and 2 metres and angles 10 and 30 degrees. The duplicate fixture would give other values, and neither missing nor empty motion supplies a sample.
   */
  test("shot grading binds motion once and keeps the first compile result for each id", (): void => {
    const rig: IAutoMovieSkeleton = {
      id: "rig",
      bones: [
        { bone: "hips", parent: null, rest: transform(0, 0, 0), constraint: null },
      ],
    };
    function key(time: number, x: number, flexion: number): IAutoMovieKeyframe {
      return {
        time,
        pose: {
          skeleton: rig.id,
          root: transform(x, 0, 0),
          joints: [{ bone: "hips", flexion, abduction: null, twist: null }],
        },
        expression: null,
        easing: "linear",
        bezier: null,
      };
    }
    const move: IAutoMovieMotion = {
      id: "move",
      skeleton: rig.id,
      duration: 1,
      loop: "none",
      keyframes: [key(0, 0, 10), key(1, 2, 30)],
    };
    function node(id: string, motion: string, x: number = 0): IAutoMovieSceneNode {
      return {
        id,
        model: "model",
        transform: transform(x, 0, -10),
        pose: null,
        motion,
      };
    }
    function angle(value: number): IAutoMovieShotPredicate {
      return {
        kind: "joint-angle",
        actor: "actor",
        bone: "hips",
        axis: "flexion",
        operator: "==",
        value,
        tolerance: 1e-9,
      };
    }
    function position(id: string, value: number): IAutoMovieShotPredicate {
      return {
        kind: "position",
        subject: { kind: "node", id },
        axis: "x",
        operator: "==",
        value,
        tolerance: 1e-9,
      };
    }
    const unusedCount: number = 24;
    let unusedIdReads: number = 0;
    const unrelated: IAutoMovieMotion[] = Array.from(
      { length: unusedCount },
      (_, index: number): IAutoMovieMotion => ({
        ...move,
        get id(): string {
          ++unusedIdReads;
          return `unused-${index}`;
        },
      }),
    );
    const contract = shotContractFixture("motion-registry");
    contract.camera.requiredSubjects = ["actor"];
    contract.opening = [
      {
        id: "start",
        description: "The offset holds the opening pose.",
        predicates: [angle(10), position("actor", 0), position("held", 3)],
      },
    ];
    contract.closing = [
      {
        id: "end",
        description: "Read the actor at clip midpoint and retain the two refusals.",
        predicates: [
          angle(20),
          position("actor", 1),
          position("bad", 0),
          position("absent", 0),
        ],
      },
    ];
    const result = AutoMovieEngineShotContract.realizeShotContract({
      contract,
      frameFormat: { width: 640, height: 360 },
      world: null,
      formations: new Map(),
      skeleton: () => rig,
      compiled: {
        eventSamples: [],
        scene: {
          id: "scene",
          name: null,
          nodes: [
            node("actor", "absent"),
            node("bad", "bad"),
            node("absent", "absent"),
            node("held", "absent", 3),
          ],
          cameras: [
            {
              id: "cam",
              transform: transform(0, 0, 0),
              fovY: 50,
              near: 0.1,
              far: 100,
              depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
            },
          ],
          lights: [],
        },
        motions: [
          move,
          ...unrelated,
          { ...move, keyframes: [key(0, 8, 60), key(1, 8, 60)] },
          { ...move, id: "bad", keyframes: [] },
          { ...move, id: "bad" },
        ],
        shot: {
          id: "motion-registry",
          name: null,
          scene: "scene",
          camera: "cam",
          duration: 1,
          performances: [
            { node: "actor", motion: "move", startOffset: 0.5 },
            { node: "held", motion: null, startOffset: 0 },
          ],
          objectMotions: [],
          cameraMotion: null,
        },
      },
    });
    assert.ok(!result.success);
    assert.ok(result.value.opening[0]!.passed, "offset opening, including the held override");
    assert.deepEqual(result.value.closing[0]!.predicates.map(({ passed }) => passed), [true, true, false, false], "midpoint binds the first result and unavailable clips fail separately");
    assert.deepEqual(result.value.closing[0]!.predicates
        .slice(2)
        .map(({ actual }) => actual), [null, null], "neither unavailable clip supplied a position");
    assert.ok(result.value.camera.every(({ passed }) => passed), "other subjects do not block the actor on either camera key");
    assert.deepEqual(
      result.errors.map(({ path, value, reason }) => [path, value, reason]),
      [
        [`$shot.compiled.motions[${unusedCount + 2}].keyframes`, "bad", 'motion "bad" must have keyframes to sample'],
        ["$shot.compiled.motions", "absent", 'motion "absent" is absent'],
      ],
    );
    assert.deepEqual(unusedIdReads, unusedCount, "each unrelated id is inspected once");
  });
});

describe("AutoMovieEngineShotContract.compileDefinedShot", (): void => {
  test("carries the refused locomotion speed from the reference synthesizer into the shot result", (): void => {
    const compiled = compileSupport(stageOf(LOWER_CROSSING, 0), 0.25, {
      synthesisSpeed: 0,
    });
    assert.ok(!compiled.success);
    assert.equal(compiled.value, null);
    assert.deepEqual(compiled.errors.map(({ phase, cause }) => [
      phase, cause?.path, cause?.value, cause?.location?.subject,
    ]), [
      ["performance", "$input.speed", 0, "knightA"],
      ["performance", "$input.speed", 0, "knightB"],
    ]);
    for (const finding of compiled.errors) {
      assert.equal(finding.cause?.reason, "Locomotion speed must be positive.");
      assert.equal(finding.cause?.fix, "Request a positive speed in metres per second.");
    }
  });

  test("preserves measured shot and beat state on a duplicate carried plant entry", (): void => {
    const stage = stageOf(LOWER_CROSSING, 0);
    const compiled = compileSupport(stage, 0.25, {
      plants: [
        { node: "departed", plants: [] },
        { node: "departed", plants: [] },
      ],
    });
    assert.equal(compiled.success, false);
    assert.deepEqual(
      compiled.errors.map(({ code, cause }) => [code, cause?.path, cause?.value]),
      [["continuity-invalid", "$input.runtime.plants[1].node", "departed"]],
    );
    assert.ok(compiled.value?.continuity);
    assert.equal(compiled.value.source.scene.id, stage.scene.id);
    assert.deepEqual(compiled.value.continuity.opening.actors.map(({ node }) => node), [
      "knightA", "knightB",
    ]);
    const lower = compiled.value.continuity.closing.actors.find(({ node }) => node === "knightA");
    assert.ok(lower && nclose(lower.transform.translation.x, 0.25));
  });

  test("preserves both original staging causes in the registered shot result", (): void => {
    const stage: IAutoMovieStage = makeStagingWrite({
      set: [{
        node: "chair",
        model: "chair",
        position: { x: 1, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 2 },
        scale: 0,
      }],
    });
    const source: ReturnType<typeof AutoMovieEngineStage.stageScene> =
      AutoMovieEngineStage.stageScene(makeScriptWrite(), stage);
    assert.equal(source.success, false);
    assert.deepEqual(source.errors.map(({ domain, kind, path }) => [domain, kind, path]), [
      ["constraint", "range", "$input.set[0].rotation"],
      ["constraint", "range", "$input.set[0].scale"],
    ]);

    const compiled: ReturnType<typeof compileSupport> = compileSupport(stage, 0);
    assert.equal(compiled.success, false);
    assert.equal(compiled.value, null);
    assert.deepEqual(compiled.errors.map(({ phase, code }) => [phase, code]), [
      ["stage", "stage-invalid"],
      ["stage", "stage-invalid"],
    ]);
    assert.deepEqual(compiled.errors.map(({ cause }) => cause), source.errors);
  });

  /**
   * Actor ground follows a named floor and crossing on the normal shot path.
   *
   * Scenarios:
   * 1. Two characters share a plan path at levels zero and three. The lower one reaches its threshold at the instant it opens.
   * 2. The lower foot resumes its last pin on the next beat, then a suspended window releases static support.
   * 3. A nonwalkable patch and entering before the threshold opens report distinct admission failures.
   * 4. A gait plants during its first cycle and loses support in its second cycle when the assigned floor is three metres below the feet.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Exercises level-scoped ground on overlapping floors, a timed threshold, a resumed plant and a suspended beat. Checks admission refusals for blocked or premature passage and a gait that loses support on its later cycle.
   * @evidence contracts/development/testing.md#behavioral-verification Runs normal staging, real gait synthesis and performance through defineShot/compileDefinedShot. Checks actual motion keys, root heights, continuity plants, and typed diagnostics. Global topmost selection cannot satisfy the lower actor's height.
   * @evidence contracts/development/testing.md#independent-expectations The two constant floors are three metres apart, the moving endpoints are authored, and the lower seam is 0.13 m; no height query supplies the expected values. The rig is a synthetic leg for a portable support oracle rather than a claim about human stair biomechanics.
   */
  test("actor ground follows a named floor and crossing on the normal shot path", (): void => {
    const crossing = LOWER_CROSSING;
    const first = compileSupport(stageOf(crossing, 0), 0.25);
    if (first.success === false)
      throw new Error(JSON.stringify(first.errors));
    assert.ok(first.value !== null);
    const lower: IAutoMovieBeatEndActorState =
      first.value.continuity.closing.actors.find(
        (actor: IAutoMovieBeatEndActorState): boolean => actor.node === "knightA",
      )!;
    const upper: IAutoMovieBeatEndActorState =
      first.value.continuity.closing.actors.find(
        (actor: IAutoMovieBeatEndActorState): boolean => actor.node === "knightB",
      )!;
    assert.ok(vclose(lower.transform.translation, { x: 0.25, y: 0, z: 0 }) &&
        vclose(upper.transform.translation, { x: 0.25, y: 3, z: 0 }), "both roots reach the same XZ at their own levels");
    const lowerPin: IAutoMovieVector3 | undefined =
      lower.footPlants?.[0]?.position;
    const upperPin: IAutoMovieVector3 | undefined =
      upper.footPlants?.[0]?.position;
    assert.ok(lowerPin !== undefined &&
        lowerPin.x >= 0.16 &&
        nclose(lowerPin.y, 0) &&
        upperPin !== undefined &&
        nclose(upperPin.y, 3), "each foot is planted on its own selected floor");
    assert.ok(first.value.source.motions.some((motion: IAutoMovieMotion): boolean =>
        motion.keyframes.some(
          (frame: IAutoMovieMotion["keyframes"][number]): boolean =>
            frame.time === 0.7,
        ),
      ), "off-grid scope change has an exact motion sample");

    const next = compileSupport(
      stageOf(
        [
          { from: 0, surfaces: ["room"] },
          { from: 0.65, surfaces: [] },
        ],
        0.25,
      ),
      0.4,
      { previous: first.value.continuity.closing },
    );
    if (next.success === false) throw new Error(JSON.stringify(next.errors));
    assert.ok(next.value !== null);
    const opening = next.value.continuity.opening.actors.find(
      (actor: IAutoMovieBeatEndActorState): boolean => actor.node === "knightA",
    )!;
    const closing = next.value.continuity.closing.actors.find(
      (actor: IAutoMovieBeatEndActorState): boolean => actor.node === "knightA",
    )!;
    assert.ok(lowerPin !== undefined &&
        opening.footPlants?.[0] !== undefined &&
        vclose(opening.footPlants[0].position, lowerPin), "resumption keeps the world pin through the cut");
    assert.ok((closing.footPlants?.length ?? 0) === 0, "an explicit carrier window ends static planting");

    const unavailable = compileSupport(
      stageOf([{ from: 0, surfaces: ["blocked"] }], 0),
      0.25,
    );
    assert.ok(unavailable.success === false &&
        unavailable.errors.some(
          (issue): boolean =>
            issue.domain === "authoring" &&
            issue.phase === "stage" &&
            issue.path === "$input.actors[0].support[0].surfaces[0]",
        ), "nonwalkable support names the stage reference");
    const uncovered = compileSupport(stageOf(crossing, 0, 0.65), 0.25);
    assert.ok(uncovered.success === false &&
        uncovered.errors.some(
          (issue): boolean =>
            issue.phase === "performance" &&
            issue.path === '$compiled["knightA"].support',
        ), "a closed threshold names the performing actor");

    const wrongLevel: IAutoMovieStage = stageOf(
      [
        { from: 0, surfaces: ["upper"] },
        { from: 1, surfaces: ["room"] },
      ],
      0,
    );
    wrongLevel.actors[0]!.position.y = 3;
    const aboveFloor = compileSupport(wrongLevel, 0.5, { seconds: 2 });
    assert.ok(aboveFloor.success === false &&
        aboveFloor.errors.some(
          (issue): boolean =>
            issue.phase === "performance" &&
            issue.path === '$compiled["knightA"].support' &&
            issue.reason.includes("full gait cycle must meet"),
        ), "a second scoped cycle must reach its floor even after planting on the first");
  });
});
